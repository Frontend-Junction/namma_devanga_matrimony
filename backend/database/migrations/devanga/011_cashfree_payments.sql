-- Run as DBA in namma_matrimony AFTER the final Batch 10. No payment is made.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'namma_matrimony' OR
 to_regclass('namma_devanga_matrimony.member_contact_unlocks') IS NULL OR
 to_regclass('namma_devanga_matrimony.payment_gateway_accounts') IS NULL THEN
 RAISE EXCEPTION 'Complete Batch 5 and final Batch 10 first.';
 END IF;
END $$;
-- Cluster role is created by DBA, initially NOLOGIN. Set login/password separately
-- with pgAdmin or psql password prompt; never place real passwords in migrations.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='namma_devanga_payment_worker') THEN
  CREATE ROLE namma_devanga_payment_worker NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='namma_devanga_payment_worker' AND
   (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls))
 OR EXISTS(SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member WHERE r.rolname='namma_devanga_payment_worker') THEN
  RAISE EXCEPTION 'Payment worker role must be restricted and have no inherited roles.';
 END IF;
END $$;
GRANT CONNECT ON DATABASE namma_matrimony TO namma_devanga_payment_worker;
SET LOCAL ROLE namma_devanga_owner;
GRANT USAGE ON SCHEMA namma_devanga_matrimony TO namma_devanga_payment_worker;
CREATE TABLE namma_devanga_matrimony.payment_method_settings (
 environment text PRIMARY KEY CHECK(environment IN ('test','live')),
 upi_enabled boolean NOT NULL DEFAULT true,
 cards_enabled boolean NOT NULL DEFAULT true
);
INSERT INTO namma_devanga_matrimony.payment_method_settings(environment) VALUES ('test'),('live');
CREATE TABLE namma_devanga_matrimony.payment_orders (
 order_id varchar(40) PRIMARY KEY CHECK(order_id ~ '^ndm_[a-f0-9]{32}$'),
 request_key uuid NOT NULL,
 profile_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_profiles(profile_id),
 user_id bigint NOT NULL REFERENCES namma_devanga_matrimony.users(user_id),
 payment_account_id bigint NOT NULL REFERENCES namma_devanga_matrimony.payment_gateway_accounts(payment_account_id),
 environment text NOT NULL REFERENCES namma_devanga_matrimony.payment_method_settings(environment),
 merchant_fingerprint char(64) NOT NULL CHECK(merchant_fingerprint ~ '^[a-f0-9]{64}$'),
 plan_id bigint NOT NULL REFERENCES namma_devanga_matrimony.membership_plans(plan_id),
 plan_code varchar(40) NOT NULL,
 plan_name varchar(100) NOT NULL,
 amount_paise bigint NOT NULL CHECK(amount_paise BETWEEN 1 AND 1000000000),
 currency char(3) NOT NULL DEFAULT 'INR' CHECK(currency='INR'),
 validity_type text NOT NULL CHECK(validity_type IN ('MONTHS','UNTIL_MARRIED')),
 duration_months integer,
 contact_limit integer NOT NULL CHECK(contact_limit BETWEEN 0 AND 100000),
 relationship_manager boolean NOT NULL,
 description jsonb NOT NULL CHECK(jsonb_typeof(description)='object'),
 customer_phone varchar(13) NOT NULL CHECK(customer_phone ~ '^\+91[6-9][0-9]{9}$'),
 methods text NOT NULL CHECK(methods IN ('upi','cc,dc','upi,cc,dc')),
 return_url text NOT NULL,
 notify_url text,
 status text NOT NULL DEFAULT 'QUEUED' CHECK(status IN ('QUEUED','PENDING','EXPIRED','PAID','REVIEW','REFUNDED')),
 provider_order_id text,
 payment_session_id text,
 subscription_id bigint UNIQUE REFERENCES namma_devanga_matrimony.member_subscriptions(subscription_id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz NOT NULL,
 next_check_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 attempt_count integer NOT NULL DEFAULT 0,
 last_issue text,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(profile_id,environment,request_key),
 UNIQUE(payment_account_id,provider_order_id),
 CHECK((validity_type='MONTHS' AND duration_months IS NOT NULL AND duration_months BETWEEN 1 AND 120)
 OR (validity_type='UNTIL_MARRIED' AND duration_months IS NULL)),
 CHECK(expires_at>created_at)
);
-- One unsettled purchase per member. REVIEW prevents a customer from paying again
-- until an operator resolves the ambiguity. Expired orders are retained for late updates.
CREATE UNIQUE INDEX payment_one_open_order ON namma_devanga_matrimony.payment_orders(profile_id,environment)
 WHERE status IN ('QUEUED','PENDING');
CREATE INDEX payment_history_idx ON namma_devanga_matrimony.payment_orders(profile_id,created_at DESC,order_id DESC);
CREATE INDEX payment_worker_idx ON namma_devanga_matrimony.payment_orders(environment,next_check_at) WHERE status IN ('QUEUED','PENDING','EXPIRED','REVIEW','PAID');
CREATE TABLE namma_devanga_matrimony.payment_transactions (
 order_id varchar(40) NOT NULL REFERENCES namma_devanga_matrimony.payment_orders(order_id),
 payment_account_id bigint NOT NULL REFERENCES namma_devanga_matrimony.payment_gateway_accounts(payment_account_id),
 provider_payment_id text NOT NULL CHECK(length(provider_payment_id) BETWEEN 1 AND 100),
 amount_paise bigint NOT NULL CHECK(amount_paise BETWEEN 0 AND 1000000000),
 currency char(3) NOT NULL CHECK(currency='INR'),
 status text NOT NULL CHECK(status IN ('SUCCESS','FAILED','PENDING','NOT_ATTEMPTED','USER_DROPPED','VOID','CANCELLED')),
 captured boolean NOT NULL,
 method text,
 bank_reference text,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(payment_account_id,provider_payment_id)
);
CREATE INDEX payment_tx_order_idx ON namma_devanga_matrimony.payment_transactions(order_id);
CREATE TABLE namma_devanga_matrimony.payment_webhook_events (
 payment_account_id bigint NOT NULL REFERENCES namma_devanga_matrimony.payment_gateway_accounts(payment_account_id),
 event_digest char(64) NOT NULL,
 order_id varchar(40) NOT NULL REFERENCES namma_devanga_matrimony.payment_orders(order_id),
 event_type varchar(80) NOT NULL,
 received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(payment_account_id,event_digest)
);
CREATE TABLE namma_devanga_matrimony.payment_refunds (
 order_id varchar(40) PRIMARY KEY REFERENCES namma_devanga_matrimony.payment_orders(order_id),
 refund_id varchar(40) NOT NULL UNIQUE CHECK(refund_id ~ '^ndr_[a-f0-9]{32}$'),
 operation_key uuid NOT NULL UNIQUE,
 amount_paise bigint NOT NULL CHECK(amount_paise>0),
 reason varchar(200) NOT NULL,
 status text NOT NULL DEFAULT 'REQUESTED' CHECK(status IN ('REQUESTED','PENDING','SUCCESS','REVIEW')),
 provider_refund_id text,
 refund_arn text,
 requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 next_check_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX payment_refund_due_idx ON namma_devanga_matrimony.payment_refunds(next_check_at) WHERE status IN ('REQUESTED','PENDING');
CREATE TABLE namma_devanga_matrimony.payment_settlements (
 order_id varchar(40) NOT NULL REFERENCES namma_devanga_matrimony.payment_orders(order_id),
 provider_payment_id text NOT NULL,
 settlement_id text NOT NULL,
 settlement_utr text,
 status text NOT NULL,
 gross_paise bigint,
 fee_paise bigint,
 fee_tax_paise bigint,
 net_paise bigint,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(order_id,provider_payment_id,settlement_id)
);
CREATE TABLE namma_devanga_matrimony.payment_audit_logs (
 audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 event_type text NOT NULL, reference text NOT NULL, detail text,
 actor text NOT NULL DEFAULT session_user, created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE FUNCTION namma_devanga_matrimony.audit_payment_account()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (OLD.account_code,OLD.environment,OLD.provider_code,OLD.merchant_reference)
   IS DISTINCT FROM (NEW.account_code,NEW.environment,NEW.provider_code,NEW.merchant_reference)
   AND EXISTS(SELECT 1 FROM namma_devanga_matrimony.payment_orders WHERE payment_account_id=OLD.payment_account_id) THEN
   RAISE EXCEPTION 'Use a new account_code for a different merchant. Historical accounts are immutable.';
  END IF;
 END IF;
 INSERT INTO namma_devanga_matrimony.payment_audit_logs(event_type,reference,detail)
 VALUES ('ACCOUNT_CONFIG',NEW.account_code,format('environment=%s primary=%s enabled=%s',NEW.environment,NEW.is_primary,NEW.is_enabled));
 RETURN NEW;
END $$;
CREATE TRIGGER audit_payment_account AFTER INSERT OR UPDATE ON namma_devanga_matrimony.payment_gateway_accounts
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.audit_payment_account();
REVOKE ALL ON FUNCTION namma_devanga_matrimony.audit_payment_account() FROM PUBLIC;

-- Reserve a price and entitlement snapshot under the same member/session lock as Batch 9.
-- A retry returns the original order; different plans never overwrite it.
CREATE FUNCTION namma_devanga_matrimony.reserve_payment_order(
 p_user bigint,p_session uuid,p_auth_env text,p_mode text,p_plan text,p_key uuid,p_order text,
 p_account bigint,p_fingerprint text,p_return text,p_notify text,p_minutes integer,p_max bigint)
 RETURNS varchar LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_profile bigint; v_current namma_devanga_matrimony.payment_orders%ROWTYPE;
 v_plan namma_devanga_matrimony.membership_plans%ROWTYPE; v_methods text; v_phone text;
BEGIN
 IF p_auth_env IS NULL OR p_mode IS NULL OR NOT ((p_auth_env='production' AND p_mode='live') OR
 (p_auth_env IN ('development','test') AND p_mode='test')) OR p_minutes NOT BETWEEN 10 AND 60 THEN
 RAISE EXCEPTION 'Invalid payment environment' USING ERRCODE='NP001'; END IF;
 v_profile:=namma_devanga_matrimony.lock_social_actor(p_user,p_session,p_auth_env);
 PERFORM namma_devanga_matrimony.lock_social_candidate(v_profile,p_auth_env);
 SELECT * INTO v_current FROM namma_devanga_matrimony.payment_orders
 WHERE profile_id=v_profile AND environment=p_mode AND request_key=p_key;
 IF FOUND THEN
  IF v_current.plan_code<>p_plan THEN RAISE EXCEPTION 'Request key reused' USING ERRCODE='NP002'; END IF;
  RETURN v_current.order_id;
 END IF;
 SELECT * INTO v_current FROM namma_devanga_matrimony.payment_orders
 WHERE profile_id=v_profile AND environment=p_mode AND status IN ('QUEUED','PENDING','REVIEW')
 ORDER BY (status='REVIEW') DESC,created_at DESC LIMIT 1;
 IF FOUND THEN
  IF v_current.plan_code<>p_plan OR v_current.status='REVIEW' THEN
   RAISE EXCEPTION 'An unresolved purchase already exists' USING ERRCODE='NP002';
  END IF; RETURN v_current.order_id;
 END IF;
 IF EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_subscriptions WHERE profile_id=v_profile
  AND status='ACTIVE' AND (ends_at IS NULL OR ends_at>clock_timestamp())) THEN
  RAISE EXCEPTION 'Active plan exists' USING ERRCODE='NP003'; END IF;
 SELECT * INTO v_plan FROM namma_devanga_matrimony.membership_plans WHERE plan_code=p_plan
 AND kind='PAID' AND is_published AND price_paise>0 AND price_paise<=p_max FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Plan unavailable' USING ERRCODE='NP004'; END IF;
 PERFORM 1 FROM namma_devanga_matrimony.payment_gateway_accounts WHERE payment_account_id=p_account AND environment=p_mode
 AND is_enabled AND is_primary AND provider_code='CASHFREE' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Primary changed' USING ERRCODE='NP005'; END IF;
 SELECT CASE WHEN upi_enabled AND cards_enabled THEN 'upi,cc,dc' WHEN upi_enabled THEN 'upi' WHEN cards_enabled THEN 'cc,dc' END
 INTO v_methods FROM namma_devanga_matrimony.payment_method_settings WHERE environment=p_mode;
 IF v_methods IS NULL THEN RAISE EXCEPTION 'No payment methods' USING ERRCODE='NP005'; END IF;
 SELECT mobile INTO v_phone FROM namma_devanga_matrimony.users WHERE user_id=p_user;
 INSERT INTO namma_devanga_matrimony.payment_orders(order_id,request_key,profile_id,user_id,payment_account_id,environment,
 merchant_fingerprint,plan_id,plan_code,plan_name,amount_paise,currency,validity_type,duration_months,contact_limit,
 relationship_manager,description,customer_phone,methods,return_url,notify_url,expires_at)
 VALUES(p_order,p_key,v_profile,p_user,p_account,p_mode,p_fingerprint,v_plan.plan_id,v_plan.plan_code,v_plan.display_name,
 v_plan.price_paise,v_plan.currency,v_plan.validity_type,v_plan.duration_months,v_plan.contact_limit,v_plan.relationship_manager,
 v_plan.description,v_phone,v_methods,p_return,p_notify,clock_timestamp()+make_interval(mins=>p_minutes));
 RETURN p_order;
END $$;
-- Trusted worker only: no user route calls this function. The worker first persists
-- a verified provider payment. Entitlement activation, receipt event and status commit together.
CREATE FUNCTION namma_devanga_matrimony.fulfill_payment_order(p_order text)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o namma_devanga_matrimony.payment_orders%ROWTYPE; v_sub bigint; v_now timestamptz; v_email text; v_count bigint;
BEGIN
 SELECT * INTO o FROM namma_devanga_matrimony.payment_orders WHERE order_id=p_order;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown order'; END IF;
 -- Match member/contact lock order: profile first, order second.
 PERFORM 1 FROM namma_devanga_matrimony.member_profiles WHERE profile_id=o.profile_id FOR UPDATE;
 SELECT * INTO o FROM namma_devanga_matrimony.payment_orders WHERE order_id=p_order FOR UPDATE;
 IF o.status='REFUNDED' THEN RETURN 'REFUNDED'; END IF;
 SELECT count(*) INTO v_count FROM namma_devanga_matrimony.payment_transactions WHERE order_id=p_order AND status='SUCCESS';
 IF v_count<>1 OR NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.payment_transactions WHERE order_id=p_order
 AND payment_account_id=o.payment_account_id AND status='SUCCESS' AND captured AND currency=o.currency AND amount_paise=o.amount_paise) THEN
  RETURN 'REVIEW';
 END IF;
 IF o.subscription_id IS NOT NULL THEN RETURN 'PAID'; END IF;
 IF EXISTS(SELECT 1 FROM namma_devanga_matrimony.payment_refunds WHERE order_id=p_order) THEN RETURN 'REVIEW'; END IF;
 SELECT u.email INTO v_email FROM namma_devanga_matrimony.users u JOIN namma_devanga_matrimony.member_profiles p USING(user_id)
 WHERE p.profile_id=o.profile_id AND u.user_id=o.user_id AND p.approval_status='APPROVED' AND u.account_status='ACTIVE'
 AND u.role='MEMBER' AND u.email_verified_at IS NOT NULL AND u.mobile_verified_at IS NOT NULL
 AND (o.environment='test' OR (u.email_verification_mode='SMTP' AND u.mobile_verification_mode='SMS'));
 IF NOT FOUND THEN RETURN 'REVIEW'; END IF;
 v_now:=clock_timestamp();
 UPDATE namma_devanga_matrimony.member_subscriptions SET status='EXPIRED'
 WHERE profile_id=o.profile_id AND status='ACTIVE' AND ends_at<=v_now;
 IF EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_subscriptions WHERE profile_id=o.profile_id AND status='ACTIVE') THEN RETURN 'REVIEW'; END IF;
 INSERT INTO namma_devanga_matrimony.member_subscriptions(profile_id,plan_id,plan_code_snapshot,plan_name_snapshot,
 price_paise_snapshot,currency,validity_type_snapshot,duration_months_snapshot,contact_limit_snapshot,
 relationship_manager_snapshot,description_snapshot,activation_reference,starts_at,ends_at)
 VALUES(o.profile_id,o.plan_id,o.plan_code,o.plan_name,o.amount_paise,o.currency,o.validity_type,o.duration_months,o.contact_limit,
 o.relationship_manager,o.description,'CASHFREE:'||o.order_id,v_now,
 CASE WHEN o.validity_type='MONTHS' THEN ((v_now AT TIME ZONE 'Asia/Kolkata')+make_interval(months=>o.duration_months)) AT TIME ZONE 'Asia/Kolkata' END)
 RETURNING subscription_id INTO v_sub;
 UPDATE namma_devanga_matrimony.payment_orders SET subscription_id=v_sub,status='PAID',payment_session_id=NULL,updated_at=clock_timestamp() WHERE order_id=p_order;
 INSERT INTO namma_devanga_matrimony.email_notification_queue(recipient,event_type,event_id)
 VALUES(v_email,'PAYMENT_SUCCESS',p_order) ON CONFLICT DO NOTHING;
 INSERT INTO namma_devanga_matrimony.payment_audit_logs(event_type,reference) VALUES('ACTIVATED',p_order);
 RETURN 'PAID';
END $$;
-- Refund request is DBA-only, not a member or password-only admin endpoint.
-- Single full refund. Multiple captures, partial refunds and externally created
-- refunds require manual reconciliation via the provider dashboard.
CREATE FUNCTION namma_devanga_matrimony.request_payment_refund(p_order text,p_refund text,p_key uuid,p_reason text)
 RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE o namma_devanga_matrimony.payment_orders%ROWTYPE;
BEGIN
 SELECT * INTO o FROM namma_devanga_matrimony.payment_orders WHERE order_id=p_order FOR UPDATE;
 IF NOT FOUND OR o.status NOT IN ('REVIEW','PAID') OR
 (SELECT count(*) FROM namma_devanga_matrimony.payment_transactions WHERE order_id=p_order AND status='SUCCESS')<>1
 OR NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.payment_transactions WHERE order_id=p_order AND status='SUCCESS' AND captured AND amount_paise=o.amount_paise)
 THEN RAISE EXCEPTION 'Only a single verified full capture can be refunded here'; END IF;
 INSERT INTO namma_devanga_matrimony.payment_refunds(order_id,refund_id,operation_key,amount_paise,reason)
 VALUES(p_order,p_refund,p_key,o.amount_paise,p_reason);
 INSERT INTO namma_devanga_matrimony.payment_audit_logs(event_type,reference,detail) VALUES('REFUND_REQUESTED',p_order,p_reason);
END $$;
CREATE FUNCTION namma_devanga_matrimony.complete_payment_refund(p_order text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o namma_devanga_matrimony.payment_orders%ROWTYPE;
BEGIN
 SELECT * INTO o FROM namma_devanga_matrimony.payment_orders WHERE order_id=p_order;
 PERFORM 1 FROM namma_devanga_matrimony.member_profiles WHERE profile_id=o.profile_id FOR UPDATE;
 SELECT * INTO o FROM namma_devanga_matrimony.payment_orders WHERE order_id=p_order FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.payment_refunds WHERE order_id=p_order AND status='SUCCESS' AND amount_paise=o.amount_paise)
 THEN RAISE EXCEPTION 'Verified full refund required'; END IF;
 UPDATE namma_devanga_matrimony.member_subscriptions SET status='CANCELLED',cancelled_at=clock_timestamp()
 WHERE subscription_id=o.subscription_id AND status<>'CANCELLED';
 UPDATE namma_devanga_matrimony.payment_orders SET status='REFUNDED',payment_session_id=NULL,updated_at=clock_timestamp() WHERE order_id=p_order;
 IF o.status<>'REFUNDED' THEN INSERT INTO namma_devanga_matrimony.payment_audit_logs(event_type,reference) VALUES('REFUND_CONFIRMED',p_order); END IF;
END $$;

CREATE FUNCTION namma_devanga_matrimony.audit_payment_status()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF OLD.status IS DISTINCT FROM NEW.status THEN
  INSERT INTO namma_devanga_matrimony.payment_audit_logs(event_type,reference,detail)
  VALUES('ORDER_STATUS',NEW.order_id,OLD.status||' -> '||NEW.status);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_payment_order_status AFTER UPDATE OF status ON namma_devanga_matrimony.payment_orders
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.audit_payment_status();
REVOKE ALL ON FUNCTION namma_devanga_matrimony.audit_payment_status() FROM PUBLIC;
-- DBA-only exception closure after confirmed absence of a payment, never creates
-- an entitlement or refund. Do not use this for a pending/debited order.
CREATE FUNCTION namma_devanga_matrimony.close_uncreated_payment_order(p_order text,p_reference text)
 RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
BEGIN
 IF length(btrim(p_reference)) NOT BETWEEN 5 AND 200 THEN RAISE EXCEPTION 'Document provider confirmation'; END IF;
 UPDATE namma_devanga_matrimony.payment_orders o SET status='EXPIRED',next_check_at='infinity'::timestamptz,
 payment_session_id=NULL,last_issue='DBA_CONFIRMED_NO_REMOTE_ORDER'
 WHERE o.order_id=p_order AND o.status='REVIEW' AND o.provider_order_id IS NULL AND o.subscription_id IS NULL
 AND NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.payment_transactions t WHERE t.order_id=o.order_id);
 IF NOT FOUND THEN RAISE EXCEPTION 'Order not eligible for manual closure'; END IF;
 INSERT INTO namma_devanga_matrimony.payment_audit_logs(event_type,reference,detail) VALUES('NO_REMOTE_ORDER_CONFIRMED',p_order,p_reference);
END $$;
REVOKE ALL ON namma_devanga_matrimony.payment_method_settings,namma_devanga_matrimony.payment_orders,
 namma_devanga_matrimony.payment_transactions,namma_devanga_matrimony.payment_webhook_events,
 namma_devanga_matrimony.payment_refunds,namma_devanga_matrimony.payment_settlements,namma_devanga_matrimony.payment_audit_logs FROM PUBLIC,namma_devanga_app,namma_devanga_payment_worker;
GRANT SELECT ON namma_devanga_matrimony.payment_method_settings,namma_devanga_matrimony.payment_orders,
 namma_devanga_matrimony.payment_refunds,namma_devanga_matrimony.payment_transactions TO namma_devanga_app;
-- HTTP app can only wake the worker and persist verified webhook receipts, not write capture state.
GRANT UPDATE(next_check_at) ON namma_devanga_matrimony.payment_orders,namma_devanga_matrimony.payment_refunds TO namma_devanga_app;
GRANT SELECT,INSERT ON namma_devanga_matrimony.payment_webhook_events TO namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.payment_gateway_accounts,namma_devanga_matrimony.payment_orders,
 namma_devanga_matrimony.payment_refunds TO namma_devanga_payment_worker;
GRANT UPDATE(status,provider_order_id,payment_session_id,next_check_at,attempt_count,last_issue,updated_at) ON namma_devanga_matrimony.payment_orders TO namma_devanga_payment_worker;
GRANT SELECT,INSERT,UPDATE ON namma_devanga_matrimony.payment_transactions,namma_devanga_matrimony.payment_settlements TO namma_devanga_payment_worker;
GRANT UPDATE(status,provider_refund_id,refund_arn,updated_at,next_check_at) ON namma_devanga_matrimony.payment_refunds TO namma_devanga_payment_worker;
GRANT SELECT(user_id,email,email_verified_at,account_status) ON namma_devanga_matrimony.users TO namma_devanga_payment_worker;
GRANT SELECT(profile_id,user_id) ON namma_devanga_matrimony.member_profiles TO namma_devanga_payment_worker;
GRANT SELECT(subscription_id,profile_id,status,ends_at) ON namma_devanga_matrimony.member_subscriptions TO namma_devanga_payment_worker;
GRANT SELECT(notification_id),INSERT(recipient,event_type,event_id,interest_day) ON namma_devanga_matrimony.email_notification_queue TO namma_devanga_payment_worker;
GRANT USAGE ON SEQUENCE namma_devanga_matrimony.email_notification_queue_notification_id_seq TO namma_devanga_payment_worker;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.reserve_payment_order(bigint,uuid,text,text,text,uuid,text,bigint,text,text,text,integer,bigint),
 namma_devanga_matrimony.fulfill_payment_order(text),namma_devanga_matrimony.complete_payment_refund(text),
 namma_devanga_matrimony.request_payment_refund(text,text,uuid,text),namma_devanga_matrimony.close_uncreated_payment_order(text,text) FROM PUBLIC,namma_devanga_app,namma_devanga_payment_worker;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.reserve_payment_order(bigint,uuid,text,text,text,uuid,text,bigint,text,text,text,integer,bigint) TO namma_devanga_app;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.fulfill_payment_order(text),namma_devanga_matrimony.complete_payment_refund(text) TO namma_devanga_payment_worker;
COMMIT;
