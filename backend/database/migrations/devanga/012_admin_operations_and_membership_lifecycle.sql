-- Batch 12: additive, after Batch 11. Apply as DBA in namma_matrimony.
-- Stop API and workers, back up first. No charge, refund, or plan price change.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'namma_matrimony' OR
    to_regclass('namma_devanga_matrimony.payment_orders') IS NULL OR
    to_regclass('namma_devanga_matrimony.member_contact_unlocks') IS NULL OR
    to_regprocedure('namma_devanga_matrimony.fulfill_payment_order(text)') IS NULL OR
    to_regprocedure('namma_devanga_matrimony.lock_social_actor(bigint,uuid,text)') IS NULL THEN
  RAISE EXCEPTION 'Complete Batches 1–11 in namma_matrimony first.';
 END IF;
 IF to_regclass('namma_devanga_matrimony.membership_lifecycle_jobs') IS NOT NULL THEN
  RAISE EXCEPTION 'Batch 12 already installed; inspect verification SQL.';
 END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;

-- A catalog version increments for admin AND direct owner DB edits.
-- The checkout/paid subscription snapshots remain unchanged.
ALTER TABLE namma_devanga_matrimony.membership_plans
 ADD COLUMN catalog_version bigint NOT NULL DEFAULT 1 CHECK(catalog_version>0);
CREATE FUNCTION namma_devanga_matrimony.bump_catalog_version()
 RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 NEW.catalog_version:=OLD.catalog_version+1;
 NEW.updated_at:=clock_timestamp();
 RETURN NEW;
END $$;
CREATE TRIGGER membership_catalog_version BEFORE UPDATE ON namma_devanga_matrimony.membership_plans
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.bump_catalog_version();

CREATE TABLE namma_devanga_matrimony.membership_closure_requests (
 request_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 subscription_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_subscriptions(subscription_id) ON DELETE RESTRICT,
 reason_code text NOT NULL CHECK(reason_code IN ('MARRIED','STOP_SEARCH')),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 reviewed_by bigint REFERENCES namma_devanga_matrimony.users(user_id) ON DELETE RESTRICT,
 reviewed_at timestamptz,
 review_note varchar(300),
 CHECK ((status='PENDING' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL)
 OR (status IN ('APPROVED','REJECTED') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND btrim(coalesce(review_note,''))<>''))
);
CREATE UNIQUE INDEX closure_one_pending_idx ON namma_devanga_matrimony.membership_closure_requests(subscription_id) WHERE status='PENDING';
CREATE INDEX closure_history_idx ON namma_devanga_matrimony.membership_closure_requests(subscription_id,request_id DESC);
CREATE INDEX closure_status_idx ON namma_devanga_matrimony.membership_closure_requests(status,request_id DESC);
CREATE TABLE namma_devanga_matrimony.membership_operations_audit (
 audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 admin_user_id bigint NOT NULL REFERENCES namma_devanga_matrimony.users(user_id) ON DELETE RESTRICT,
 action text NOT NULL CHECK(action IN ('PLAN_UPDATE','CLOSURE_REVIEW','MEMBER_STATUS')),
 reference text NOT NULL,
 details jsonb NOT NULL CHECK(jsonb_typeof(details)='object'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- Durable due-date jobs. Unique subscription + event, no repeated polling of
-- every member, and no SMTP/network I/O inside a transaction.
CREATE TABLE namma_devanga_matrimony.membership_lifecycle_jobs (
 job_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 subscription_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_subscriptions(subscription_id) ON DELETE RESTRICT,
 event_type text NOT NULL CHECK(event_type IN ('PLAN_EXPIRING_7D','PLAN_EXPIRING_1D','PLAN_EXPIRED')),
 due_at timestamptz NOT NULL,
 completed_at timestamptz,
 outcome text CHECK(outcome IN ('QUEUED','SKIPPED')),
 UNIQUE(subscription_id,event_type),
 CHECK((completed_at IS NULL)=(outcome IS NULL))
);
CREATE INDEX lifecycle_jobs_due_idx ON namma_devanga_matrimony.membership_lifecycle_jobs(due_at,job_id) WHERE completed_at IS NULL;

-- Batch 11 inserts verified paid terms. Schedule reminders as part of that
-- same transaction, including existing terms once on migration. No jobs for
-- Till You Marry or free memberships. India has fixed UTC+05:30.
CREATE FUNCTION namma_devanga_matrimony.schedule_membership_jobs()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.ends_at IS NOT NULL AND NEW.status='ACTIVE' THEN
  INSERT INTO namma_devanga_matrimony.membership_lifecycle_jobs(subscription_id,event_type,due_at)
  VALUES (NEW.subscription_id,'PLAN_EXPIRING_7D',NEW.ends_at-interval '168 hours'),
         (NEW.subscription_id,'PLAN_EXPIRING_1D',NEW.ends_at-interval '24 hours'),
         (NEW.subscription_id,'PLAN_EXPIRED',NEW.ends_at)
  ON CONFLICT(subscription_id,event_type) DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER membership_schedule_jobs AFTER INSERT ON namma_devanga_matrimony.member_subscriptions
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.schedule_membership_jobs();
INSERT INTO namma_devanga_matrimony.membership_lifecycle_jobs(subscription_id,event_type,due_at)
 SELECT s.subscription_id,j.event_type,s.ends_at-j.offset_time
 FROM namma_devanga_matrimony.member_subscriptions s
 CROSS JOIN (VALUES ('PLAN_EXPIRING_7D',interval '168 hours'),('PLAN_EXPIRING_1D',interval '24 hours'),('PLAN_EXPIRED',interval '0 hours')) j(event_type,offset_time)
 WHERE s.ends_at IS NOT NULL AND (s.status='ACTIVE' OR (s.status='EXPIRED' AND s.ends_at>clock_timestamp()-interval '168 hours'))
 ON CONFLICT(subscription_id,event_type) DO NOTHING;

-- Pure eligibility predicate shared by scheduler and existing email worker.
-- Exact window prevents outdated reminder copy and sends no expiry email
-- after replacement membership, closure, account suspension or verification change.
CREATE FUNCTION namma_devanga_matrimony.membership_notice_eligible(
 p_subscription bigint,p_event text,p_recipient text,p_environment text,p_at timestamptz
) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $$
 SELECT EXISTS(
 SELECT 1 FROM namma_devanga_matrimony.member_subscriptions s
 JOIN namma_devanga_matrimony.member_profiles p ON p.profile_id=s.profile_id
 JOIN namma_devanga_matrimony.users u ON u.user_id=p.user_id
 WHERE s.subscription_id=p_subscription AND s.ends_at IS NOT NULL
   AND p.approval_status='APPROVED' AND u.role='MEMBER' AND u.account_status='ACTIVE'
   AND u.email_verified_at IS NOT NULL AND u.mobile_verified_at IS NOT NULL
   AND u.email=p_recipient
   AND p_environment IN ('development','test','production')
   AND (p_environment<>'production' OR (u.email_verification_mode='SMTP' AND u.mobile_verification_mode='SMS'))
   AND (
     (p_event='PLAN_EXPIRING_7D' AND s.status='ACTIVE' AND p_at>=s.ends_at-interval '168 hours' AND p_at<s.ends_at-interval '144 hours')
     OR (p_event='PLAN_EXPIRING_1D' AND s.status='ACTIVE' AND p_at>=s.ends_at-interval '24 hours' AND p_at<s.ends_at)
     OR (p_event='PLAN_EXPIRED' AND s.status='EXPIRED' AND p_at>=s.ends_at AND p_at<s.ends_at+interval '168 hours'
         AND NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_subscriptions newer
               WHERE newer.profile_id=s.profile_id AND newer.subscription_id<>s.subscription_id
                 AND newer.starts_at>=s.ends_at AND newer.starts_at<=p_at))
   )
 );
$$;

CREATE FUNCTION namma_devanga_matrimony.process_membership_lifecycle_jobs(p_limit integer,p_environment text)
 RETURNS TABLE(processed integer,queued integer,expired integer,skipped integer)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE j record; s namma_devanga_matrimony.member_subscriptions%ROWTYPE;
 v_email text; v_now timestamptz; v_count integer; v_outcome text;
BEGIN
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 200 OR p_environment IS NULL OR p_environment NOT IN ('development','test','production') THEN
  RAISE EXCEPTION 'Invalid job settings' USING ERRCODE='NL001';
 END IF;
 processed:=0;queued:=0;expired:=0;skipped:=0;
 -- Prevent competing batches from locking different jobs for the same term.
 IF NOT pg_try_advisory_xact_lock(83412012,2) THEN RETURN NEXT; RETURN; END IF;
 FOR j IN SELECT x.job_id,x.subscription_id,x.event_type
   FROM namma_devanga_matrimony.membership_lifecycle_jobs x
   WHERE x.completed_at IS NULL AND x.due_at<=statement_timestamp()
   ORDER BY x.due_at,x.job_id LIMIT p_limit FOR UPDATE SKIP LOCKED
 LOOP
   -- Lock exactly this purchased term, rather than the account or payment order.
   SELECT * INTO s FROM namma_devanga_matrimony.member_subscriptions z WHERE z.subscription_id=j.subscription_id FOR UPDATE;
   v_now:=clock_timestamp();
   IF j.event_type='PLAN_EXPIRED' AND s.status='ACTIVE' AND s.ends_at<=v_now THEN
     UPDATE namma_devanga_matrimony.member_subscriptions SET status='EXPIRED' WHERE subscription_id=s.subscription_id;
     expired:=expired+1;
   END IF;
   SELECT u.email INTO v_email FROM namma_devanga_matrimony.member_profiles p
    JOIN namma_devanga_matrimony.users u ON u.user_id=p.user_id WHERE p.profile_id=s.profile_id;
   v_outcome:='SKIPPED';
   IF namma_devanga_matrimony.membership_notice_eligible(s.subscription_id,j.event_type,v_email,p_environment,v_now) THEN
     INSERT INTO namma_devanga_matrimony.email_notification_queue(recipient,event_type,event_id)
     VALUES(v_email,j.event_type,'membership:'||s.subscription_id::text)
     ON CONFLICT DO NOTHING;
     GET DIAGNOSTICS v_count=ROW_COUNT;
     -- Both insert and completion are atomic. An existing per-event row
     -- means previously queued, never a second provider send.
     queued:=queued+v_count;
     v_outcome:='QUEUED';
   ELSE skipped:=skipped+1;
   END IF;
   UPDATE namma_devanga_matrimony.membership_lifecycle_jobs
   SET completed_at=clock_timestamp(),outcome=v_outcome WHERE job_id=j.job_id;
   processed:=processed+1;
 END LOOP;
 RETURN NEXT;
END $$;

-- Private helper mirrors Batch 7's live admin session and MFA-mode check.
-- Only protected definer functions call this, not HTTP-provided role flags.
CREATE FUNCTION namma_devanga_matrimony.lock_operations_admin(
 p_admin bigint,p_session uuid,p_environment text,p_mfa boolean
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 PERFORM 1 FROM namma_devanga_matrimony.auth_sessions s
 JOIN namma_devanga_matrimony.users u ON u.user_id=s.user_id
 WHERE s.session_id=p_session AND s.user_id=p_admin AND s.environment=p_environment
 AND p_environment IN ('development','test','production')
 AND s.role_at_login='ADMIN' AND u.role='ADMIN' AND u.account_status='ACTIVE'
 AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp()
 AND ((p_mfa AND s.mfa_verified_at IS NOT NULL AND EXISTS(
   SELECT 1 FROM namma_devanga_matrimony.admin_mfa_credentials m WHERE m.user_id=u.user_id))
 OR (NOT p_mfa AND s.mfa_verified_at IS NULL))
 FOR UPDATE OF s,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Admin session required' USING ERRCODE='NL002'; END IF;
END $$;

-- Only the four advertised paid plans may be edited through the admin UI.
-- Expected version detects competing edits, including DBA catalog changes.
-- Existing relationship_manager flag is descriptive plan metadata only;
-- no manager accounts, assignments, or separate manager entitlement checks.
CREATE FUNCTION namma_devanga_matrimony.update_managed_plan(
 p_admin bigint,p_session uuid,p_environment text,p_mfa boolean,p_code text,p_version bigint,
 p_name text,p_price bigint,p_validity text,p_months integer,p_limit integer,p_manager boolean,
 p_description jsonb,p_badge text,p_published boolean,p_sort integer
) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE old_plan namma_devanga_matrimony.membership_plans%ROWTYPE; v_version bigint;
BEGIN
 PERFORM namma_devanga_matrimony.lock_operations_admin(p_admin,p_session,p_environment,p_mfa);
 IF p_code IS NULL OR p_code NOT IN ('THREE_MONTHS','SIX_MONTHS','ONE_YEAR','UNTIL_MARRIED')
 OR p_version IS NULL OR p_version<1 OR p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 100
 OR (p_price IS NOT NULL AND p_price NOT BETWEEN 1 AND 1000000000)
 OR p_validity IS NULL OR p_validity NOT IN ('MONTHS','UNTIL_MARRIED')
 OR (p_validity='MONTHS' AND (p_months IS NULL OR p_months NOT BETWEEN 1 AND 120))
 OR (p_validity='UNTIL_MARRIED' AND p_months IS NOT NULL)
 OR p_limit IS NULL OR p_limit NOT BETWEEN 0 AND 100000 OR p_manager IS NULL
 OR p_published IS NULL OR (p_published AND p_price IS NULL)
 OR p_sort IS NULL OR p_sort NOT BETWEEN 0 AND 10000 OR length(coalesce(p_badge,''))>60
 OR p_description IS NULL OR jsonb_typeof(p_description) IS DISTINCT FROM 'object'
 OR octet_length(p_description::text)>12000 THEN
  RAISE EXCEPTION 'Invalid plan settings' USING ERRCODE='NL001';
 END IF;
 IF jsonb_typeof(p_description->'intro') IS DISTINCT FROM 'string'
 OR length(p_description->>'intro')>1000
 OR jsonb_typeof(p_description->'highlights') IS DISTINCT FROM 'array'
 OR (p_description-'intro'-'highlights')<>'{}'::jsonb THEN
  RAISE EXCEPTION 'Invalid description' USING ERRCODE='NL001';
 END IF;
 IF jsonb_array_length(p_description->'highlights')>12 OR EXISTS(
 SELECT 1 FROM jsonb_array_elements(p_description->'highlights') AS t(value)
 WHERE jsonb_typeof(t.value)<>'string' OR length(t.value#>>'{}')>300) THEN
  RAISE EXCEPTION 'Invalid highlights' USING ERRCODE='NL001';
 END IF;
 SELECT * INTO old_plan FROM namma_devanga_matrimony.membership_plans WHERE plan_code=p_code AND kind='PAID' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Plan missing' USING ERRCODE='NL003'; END IF;
 IF old_plan.catalog_version<>p_version THEN RAISE EXCEPTION 'Catalog version changed' USING ERRCODE='NL004'; END IF;
 UPDATE namma_devanga_matrimony.membership_plans
 SET display_name=btrim(p_name),price_paise=p_price,validity_type=p_validity,duration_months=p_months,
     contact_limit=p_limit,relationship_manager=p_manager,description=p_description,badge_text=nullif(btrim(p_badge),''),
     is_published=p_published,sort_order=p_sort
 WHERE plan_id=old_plan.plan_id RETURNING catalog_version INTO v_version;
 INSERT INTO namma_devanga_matrimony.membership_operations_audit(admin_user_id,action,reference,details)
 VALUES(p_admin,'PLAN_UPDATE',p_code,jsonb_build_object('before',to_jsonb(old_plan),
     'after',(SELECT to_jsonb(p) FROM namma_devanga_matrimony.membership_plans p WHERE p.plan_id=old_plan.plan_id)));
 RETURN v_version;
END $$;

-- Voluntary closure of an until-married term. Does not hide/delete a profile,
-- modify a payment, charge/refund money, or waive statutory refund rights.
CREATE FUNCTION namma_devanga_matrimony.request_membership_closure(
 p_user bigint,p_session uuid,p_environment text,p_reason text
) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_profile bigint; v_sub bigint; v_request bigint; v_reason text;
BEGIN
 IF p_reason IS NULL OR p_reason NOT IN ('MARRIED','STOP_SEARCH') THEN RAISE EXCEPTION 'Invalid reason' USING ERRCODE='NL001'; END IF;
 v_profile:=namma_devanga_matrimony.lock_social_actor(p_user,p_session,p_environment);
 SELECT subscription_id INTO v_sub FROM namma_devanga_matrimony.member_subscriptions
 WHERE profile_id=v_profile AND status='ACTIVE' AND starts_at<=clock_timestamp()
 AND validity_type_snapshot='UNTIL_MARRIED' AND ends_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'No active until-married term' USING ERRCODE='NL005'; END IF;
 SELECT request_id,reason_code INTO v_request,v_reason FROM namma_devanga_matrimony.membership_closure_requests
 WHERE subscription_id=v_sub AND status='PENDING';
 IF FOUND THEN
  IF v_reason<>p_reason THEN RAISE EXCEPTION 'Pending closure exists' USING ERRCODE='NL004'; END IF;
  RETURN v_request;
 END IF;
 INSERT INTO namma_devanga_matrimony.membership_closure_requests(subscription_id,reason_code)
 VALUES(v_sub,p_reason) RETURNING request_id INTO v_request;
 RETURN v_request;
END $$;

CREATE FUNCTION namma_devanga_matrimony.review_membership_closure(
 p_admin bigint,p_session uuid,p_environment text,p_mfa boolean,p_request bigint,p_decision text,p_note text
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r namma_devanga_matrimony.membership_closure_requests%ROWTYPE;
 s namma_devanga_matrimony.member_subscriptions%ROWTYPE;
BEGIN
 PERFORM namma_devanga_matrimony.lock_operations_admin(p_admin,p_session,p_environment,p_mfa);
 IF p_decision IS NULL OR p_decision NOT IN ('APPROVED','REJECTED') OR p_note IS NULL OR length(btrim(p_note)) NOT BETWEEN 1 AND 300
 THEN RAISE EXCEPTION 'Invalid closure review' USING ERRCODE='NL001'; END IF;
 SELECT * INTO r FROM namma_devanga_matrimony.membership_closure_requests WHERE request_id=p_request;
 IF NOT FOUND THEN RAISE EXCEPTION 'Closure request not found' USING ERRCODE='NL003'; END IF;
 -- Lock term before request, matching member request path.
 SELECT * INTO s FROM namma_devanga_matrimony.member_subscriptions WHERE subscription_id=r.subscription_id FOR UPDATE;
 SELECT * INTO r FROM namma_devanga_matrimony.membership_closure_requests WHERE request_id=p_request FOR UPDATE;
 IF r.status<>'PENDING' THEN
  IF r.status=p_decision THEN RETURN r.status; END IF;
  RAISE EXCEPTION 'Already reviewed' USING ERRCODE='NL004';
 END IF;
 IF p_decision='APPROVED' THEN
  IF s.status<>'ACTIVE' OR s.validity_type_snapshot<>'UNTIL_MARRIED' OR s.starts_at>clock_timestamp() THEN
    RAISE EXCEPTION 'Subscription not eligible; review request separately' USING ERRCODE='NL005';
  END IF;
  UPDATE namma_devanga_matrimony.member_subscriptions SET status='CANCELLED',cancelled_at=clock_timestamp()
  WHERE subscription_id=s.subscription_id;
 END IF;
 UPDATE namma_devanga_matrimony.membership_closure_requests
 SET status=p_decision,reviewed_at=clock_timestamp(),reviewed_by=p_admin,review_note=btrim(p_note) WHERE request_id=p_request;
 INSERT INTO namma_devanga_matrimony.membership_operations_audit(admin_user_id,action,reference,details)
 VALUES(p_admin,'CLOSURE_REVIEW',p_request::text,jsonb_build_object('decision',p_decision,'subscriptionId',s.subscription_id::text));
 RETURN p_decision;
END $$;

-- Suspend an approved or pending member's access without deleting their
-- biodata or financial history. Restoring does NOT override profile approval.
CREATE FUNCTION namma_devanga_matrimony.set_member_operational_status(
 p_admin bigint,p_session uuid,p_environment text,p_mfa boolean,p_matrimony text,p_expected text,p_target text,p_reason text
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_user bigint; v_old text;
BEGIN
 PERFORM namma_devanga_matrimony.lock_operations_admin(p_admin,p_session,p_environment,p_mfa);
 IF p_matrimony IS NULL OR p_matrimony !~ '^NDM[0-9]{8,19}$'
 OR p_expected IS NULL OR p_expected NOT IN ('ACTIVE','SUSPENDED')
 OR p_target IS NULL OR p_target NOT IN ('ACTIVE','SUSPENDED') OR p_expected=p_target
 OR p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 1 AND 300 THEN
  RAISE EXCEPTION 'Invalid account status change' USING ERRCODE='NL001';
 END IF;
 SELECT u.user_id,u.account_status INTO v_user,v_old
 FROM namma_devanga_matrimony.member_profiles p JOIN namma_devanga_matrimony.users u ON u.user_id=p.user_id
 WHERE p.matrimony_id=p_matrimony AND u.role='MEMBER' FOR UPDATE OF p,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Member not found' USING ERRCODE='NL003'; END IF;
 IF v_old<>p_expected THEN RAISE EXCEPTION 'Account status changed' USING ERRCODE='NL004'; END IF;
 UPDATE namma_devanga_matrimony.users SET account_status=p_target,updated_at=clock_timestamp() WHERE user_id=v_user AND role='MEMBER';
 -- Revoke previous sessions for both directions; restoring requires fresh login.
 UPDATE namma_devanga_matrimony.auth_sessions SET revoked_at=clock_timestamp() WHERE user_id=v_user AND revoked_at IS NULL;
 INSERT INTO namma_devanga_matrimony.membership_operations_audit(admin_user_id,action,reference,details)
 VALUES(p_admin,'MEMBER_STATUS',p_matrimony,jsonb_build_object('previous',v_old,'current',p_target,'reason',btrim(p_reason)));
 RETURN p_target;
END $$;

-- Dashboard snapshot intentionally contains only aggregate counts. Compute
-- outside the request path with a DB-wide transaction lock to avoid overlap.
CREATE TABLE namma_devanga_matrimony.operations_dashboard_snapshots (
 payment_environment text PRIMARY KEY CHECK(payment_environment IN ('test','live')),
 calculated_at timestamptz NOT NULL,
 metrics jsonb NOT NULL CHECK(jsonb_typeof(metrics)='object')
);
CREATE FUNCTION namma_devanga_matrimony.refresh_operations_dashboard(p_environment text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_at timestamptz:=statement_timestamp(); v_metrics jsonb;
BEGIN
 IF p_environment IS NULL OR p_environment NOT IN ('test','live') THEN RAISE EXCEPTION 'Invalid environment' USING ERRCODE='NL001'; END IF;
 IF NOT pg_try_advisory_xact_lock(83412012,1) THEN RETURN false; END IF;
 SELECT jsonb_build_object(
  'profiles',(SELECT jsonb_build_object('total',count(*),'pending',count(*) FILTER(WHERE approval_status='PENDING'),
    'approved',count(*) FILTER(WHERE approval_status='APPROVED'),'rejected',count(*) FILTER(WHERE approval_status='REJECTED')) FROM namma_devanga_matrimony.member_profiles),
  'subscriptions',(SELECT jsonb_build_object('active',count(*) FILTER(WHERE s.status='ACTIVE' AND s.starts_at<=v_at AND (s.ends_at IS NULL OR s.ends_at>v_at)),
    'expiringNext7Days',count(*) FILTER(WHERE s.status='ACTIVE' AND s.ends_at>v_at AND s.ends_at<=v_at+interval '168 hours'))
    FROM namma_devanga_matrimony.member_subscriptions s),
  'payments',(SELECT jsonb_build_object('queued',count(*) FILTER(WHERE status='QUEUED'),'pending',count(*) FILTER(WHERE status='PENDING'),
    'review',count(*) FILTER(WHERE status='REVIEW'),'paid',count(*) FILTER(WHERE status='PAID'),'refunded',count(*) FILTER(WHERE status='REFUNDED'))
    FROM namma_devanga_matrimony.payment_orders WHERE environment=p_environment),
  'suspendedMembers',(SELECT count(*) FROM namma_devanga_matrimony.users WHERE role='MEMBER' AND account_status='SUSPENDED'),
  'pendingClosures',(SELECT count(*) FROM namma_devanga_matrimony.membership_closure_requests WHERE status='PENDING'),
  'dueLifecycleJobs',(SELECT count(*) FROM namma_devanga_matrimony.membership_lifecycle_jobs WHERE completed_at IS NULL AND due_at<=v_at)
 ) INTO v_metrics;
 INSERT INTO namma_devanga_matrimony.operations_dashboard_snapshots(payment_environment,calculated_at,metrics)
 VALUES(p_environment,v_at,v_metrics)
 ON CONFLICT(payment_environment) DO UPDATE SET calculated_at=EXCLUDED.calculated_at,metrics=EXCLUDED.metrics;
 RETURN true;
END $$;

-- Keyset pagination indexes. One-time build: schedule maintenance on large DB.
CREATE INDEX operations_sub_status_idx ON namma_devanga_matrimony.member_subscriptions(status,subscription_id DESC);
CREATE INDEX operations_order_environment_idx ON namma_devanga_matrimony.payment_orders(environment,created_at DESC,order_id DESC);
CREATE INDEX operations_order_status_idx ON namma_devanga_matrimony.payment_orders(environment,status,created_at DESC,order_id DESC);
REVOKE ALL ON namma_devanga_matrimony.membership_closure_requests,namma_devanga_matrimony.membership_operations_audit,
 namma_devanga_matrimony.membership_lifecycle_jobs,namma_devanga_matrimony.operations_dashboard_snapshots FROM PUBLIC,namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.membership_closure_requests,namma_devanga_matrimony.membership_operations_audit,
 namma_devanga_matrimony.operations_dashboard_snapshots TO namma_devanga_app;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.bump_catalog_version(),namma_devanga_matrimony.schedule_membership_jobs(),
 namma_devanga_matrimony.lock_operations_admin(bigint,uuid,text,boolean) FROM PUBLIC,namma_devanga_app;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.membership_notice_eligible(bigint,text,text,text,timestamptz),
 namma_devanga_matrimony.process_membership_lifecycle_jobs(integer,text),
 namma_devanga_matrimony.refresh_operations_dashboard(text),
 namma_devanga_matrimony.update_managed_plan(bigint,uuid,text,boolean,text,bigint,text,bigint,text,integer,integer,boolean,jsonb,text,boolean,integer),
 namma_devanga_matrimony.request_membership_closure(bigint,uuid,text,text),
 namma_devanga_matrimony.review_membership_closure(bigint,uuid,text,boolean,bigint,text,text),
 namma_devanga_matrimony.set_member_operational_status(bigint,uuid,text,boolean,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.membership_notice_eligible(bigint,text,text,text,timestamptz),
 namma_devanga_matrimony.process_membership_lifecycle_jobs(integer,text),
 namma_devanga_matrimony.refresh_operations_dashboard(text),
 namma_devanga_matrimony.update_managed_plan(bigint,uuid,text,boolean,text,bigint,text,bigint,text,integer,integer,boolean,jsonb,text,boolean,integer),
 namma_devanga_matrimony.request_membership_closure(bigint,uuid,text,text),
 namma_devanga_matrimony.review_membership_closure(bigint,uuid,text,boolean,bigint,text,text),
 namma_devanga_matrimony.set_member_operational_status(bigint,uuid,text,boolean,text,text,text,text) TO namma_devanga_app;
COMMIT;
