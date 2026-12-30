-- Run as authorized DBA in namma_matrimony AFTER revised Batch 12.
-- Stop API and workers during migration. No real emails/payments emitted.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'namma_matrimony' OR
 to_regclass('namma_devanga_matrimony.operations_dashboard_snapshots') IS NULL OR
 to_regclass('namma_devanga_matrimony.membership_lifecycle_jobs') IS NULL THEN
 RAISE EXCEPTION 'Apply revised Batch 12 first.';
 END IF;
 IF to_regclass('namma_devanga_matrimony.email_templates') IS NOT NULL THEN RAISE EXCEPTION 'Batch 13 already exists; inspect before proceeding.'; END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;
CREATE TABLE namma_devanga_matrimony.email_templates (
 event_code text PRIMARY KEY CHECK(event_code IN ('EMAIL_OTP','PROFILE_APPROVED','PROFILE_REJECTED','INTEREST_RECEIVED','INTEREST_ACCEPTED','PAYMENT_SUCCESS','PAYMENT_FAILED','REFUND_SUCCESS','PLAN_EXPIRING_7D','PLAN_EXPIRING_1D','PLAN_EXPIRED','PASSWORD_RESET')),
 subject text NOT NULL CHECK(length(btrim(subject)) BETWEEN 1 AND 180),
 heading text NOT NULL CHECK(length(btrim(heading)) BETWEEN 1 AND 180),
 body text NOT NULL CHECK(length(btrim(body)) BETWEEN 1 AND 6000),
 action_label text CHECK(length(btrim(action_label)) BETWEEN 1 AND 80),
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((event_code='EMAIL_OTP')=(action_label IS NULL))
);
-- Only plain text + the named placeholder; no executable markup, raw URL,
-- configurable recipient or arbitrary action destination.
CREATE FUNCTION namma_devanga_matrimony.validate_email_template()
 RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE v text;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.event_code<>OLD.event_code THEN RAISE EXCEPTION 'Template event code cannot change'; END IF;
  NEW.version:=OLD.version+1; NEW.updated_at:=clock_timestamp();
 ELSE NEW.version:=1; NEW.updated_at:=clock_timestamp(); END IF;
 IF NEW.subject ~ '[[:cntrl:]]' OR NEW.heading ~ '[[:cntrl:]]' OR NEW.action_label ~ '[[:cntrl:]]' OR
 regexp_replace(NEW.body,chr(10),'','g') ~ '[[:cntrl:]]' THEN
  RAISE EXCEPTION 'Use plain text, no control characters except body line breaks';
 END IF;
 FOREACH v IN ARRAY ARRAY[NEW.subject,NEW.heading,NEW.body,NEW.action_label] LOOP
  IF v ~* '(https?://|www[.]|mailto:|javascript:|data:|<[^>]*>)' OR replace(v,'{{name}}','') ~ '[{}]' THEN
   RAISE EXCEPTION 'Only plain text and {{name}} allowed; links are server-controlled';
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_email_template BEFORE INSERT OR UPDATE ON namma_devanga_matrimony.email_templates
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.validate_email_template();
REVOKE ALL ON FUNCTION namma_devanga_matrimony.validate_email_template() FROM PUBLIC;
REVOKE ALL ON namma_devanga_matrimony.email_templates FROM PUBLIC,namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.email_templates TO namma_devanga_app;

INSERT INTO namma_devanga_matrimony.email_templates(event_code,subject,heading,body,action_label) VALUES
('EMAIL_OTP','Verify your email | Namma Devanga Matrimony','Verify your email address','Use the verification code below to continue creating your profile. It is valid for 5 minutes. Never share this code with anyone.',NULL),
('PROFILE_APPROVED','Congratulations! Your matrimony profile is approved','Welcome to Namma Devanga Matrimony!','Dear {{name}},

Your profile has been reviewed and approved. We are delighted to welcome you to our community. Your journey towards finding a meaningful connection begins here.','Login to your account'),
('PROFILE_REJECTED','An update on your matrimony profile','Your profile needs attention','Dear {{name}},

Your profile could not be approved at this time. Please review the reason below and contact our support team for assistance.','Contact support'),
('INTEREST_RECEIVED','You have new interests on Namma Devanga Matrimony','New connections are waiting for you','Dear {{name}},

Members have expressed interest in your profile. Here is a consolidated update. Sign in to view the latest status of your received interests.','View received interests'),
('INTEREST_ACCEPTED','Your interest has been accepted','A meaningful connection begins','Dear {{name}},

A member has accepted your interest. Sign in to continue your journey and view your interests.','View accepted interests'),
('PAYMENT_SUCCESS','Payment confirmed | Your membership receipt','Thank you for upgrading your membership','Dear {{name}},

Your payment has been verified and your membership has been activated. Keep these payment details for your records.','View payment details'),
('PAYMENT_FAILED','An update on your membership payment','Payment was not completed','Dear {{name}},

Your payment attempt was reported unsuccessful and the order has expired. Please check the current payment status before attempting another payment. If your bank shows a debit, contact support with the order ID.','Check payment status'),
('REFUND_SUCCESS','Your membership refund has been confirmed','Refund confirmed','Dear {{name}},

Our payment provider has confirmed your refund. Your bank may take additional time to reflect the credit. Keep the reference below for any follow-up.','View refund details'),
('PLAN_EXPIRING_7D','Your membership expires within 7 days','Continue your journey','Dear {{name}},

Your membership is nearing its expiry date. Review your membership and renewal options to continue accessing paid contact details.','View membership plans'),
('PLAN_EXPIRING_1D','Your membership expires within 24 hours','Your membership ends soon','Dear {{name}},

Your membership is due to expire within 24 hours. You can continue visiting profiles and sending interests even after expiry. Renew to regain paid contact access.','View membership plans'),
('PLAN_EXPIRED','Your membership has expired','Your membership has ended','Dear {{name}},

Your paid membership has expired. You can still browse profiles and send interests for free. Select a new membership whenever you are ready.','View membership plans'),
('PASSWORD_RESET','Reset your Namma Devanga Matrimony password','Reset your password','Dear {{name}},

We received a request to reset your password. Use the secure button below to choose a new password. If you did not request this change, you may ignore this email.','Reset password');

-- Add new event types without dropping existing queued notifications or old
-- uniqueness. Batch 9's per-interest event insert remains unchanged.
ALTER TABLE namma_devanga_matrimony.email_notification_queue
 DROP CONSTRAINT email_notification_queue_event_type_check;
ALTER TABLE namma_devanga_matrimony.email_notification_queue ADD CONSTRAINT email_notification_queue_event_type_check
 CHECK(event_type IN ('PROFILE_APPROVED','PROFILE_REJECTED','INTEREST_RECEIVED','INTEREST_ACCEPTED','PAYMENT_SUCCESS','PAYMENT_FAILED','REFUND_SUCCESS','PLAN_EXPIRING_7D','PLAN_EXPIRING_1D','PLAN_EXPIRED','PASSWORD_RESET'));

-- Each recipient has at most one digest attempt per IST calendar day. Retain
-- ledger after ambiguous SMTP outcomes. Quota deferral (before send) releases it.
CREATE TABLE namma_devanga_matrimony.email_interest_digest_runs (
 digest_id uuid PRIMARY KEY,
 recipient varchar(254) NOT NULL CHECK(recipient=lower(btrim(recipient))),
 send_day date NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(recipient,send_day)
);
ALTER TABLE namma_devanga_matrimony.email_notification_queue ADD COLUMN digest_id uuid
 REFERENCES namma_devanga_matrimony.email_interest_digest_runs(digest_id);
CREATE INDEX email_interest_digest_pending_idx ON namma_devanga_matrimony.email_notification_queue(interest_day,available_at,recipient,notification_id)
 WHERE status='PENDING' AND event_type='INTEREST_RECEIVED';
CREATE INDEX email_interest_digest_rows_idx ON namma_devanga_matrimony.email_notification_queue(digest_id) WHERE digest_id IS NOT NULL;
CREATE INDEX email_notification_immediate_idx ON namma_devanga_matrimony.email_notification_queue(available_at,notification_id)
 WHERE status='PENDING' AND event_type<>'INTEREST_RECEIVED';
REVOKE ALL ON namma_devanga_matrimony.email_interest_digest_runs FROM PUBLIC,namma_devanga_app;
GRANT SELECT,INSERT,DELETE ON namma_devanga_matrimony.email_interest_digest_runs TO namma_devanga_app;

-- Refund receipt only after the existing trusted finalization changes the order
-- to REFUNDED and the matching full refund is confirmed. No new gateway calls.
CREATE FUNCTION namma_devanga_matrimony.queue_confirmed_refund_email()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF OLD.status IS DISTINCT FROM NEW.status AND NEW.status='REFUNDED' THEN
  INSERT INTO namma_devanga_matrimony.email_notification_queue(recipient,event_type,event_id)
  SELECT u.email,'REFUND_SUCCESS',NEW.order_id FROM namma_devanga_matrimony.users u
   JOIN namma_devanga_matrimony.payment_refunds r ON r.order_id=NEW.order_id
   WHERE u.user_id=NEW.user_id AND u.email_verified_at IS NOT NULL AND r.status='SUCCESS' AND r.amount_paise=NEW.amount_paise
   ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER queue_confirmed_refund_email AFTER UPDATE OF status ON namma_devanga_matrimony.payment_orders
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.queue_confirmed_refund_email();
REVOKE ALL ON FUNCTION namma_devanga_matrimony.queue_confirmed_refund_email() FROM PUBLIC,namma_devanga_app,namma_devanga_payment_worker;

-- Member-only password recovery. No plaintext password or token is stored.
CREATE TABLE namma_devanga_matrimony.member_password_reset_requests (
 request_id uuid PRIMARY KEY,
 user_id bigint NOT NULL REFERENCES namma_devanga_matrimony.users(user_id) ON DELETE CASCADE,
 email varchar(254) NOT NULL,
 environment text NOT NULL CHECK(environment IN ('development','test','production')),
 requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 token_hash char(64) UNIQUE CHECK(token_hash ~ '^[a-f0-9]{64}$'),
 token_expires_at timestamptz,
 used_at timestamptz,
 CHECK((token_hash IS NULL)=(token_expires_at IS NULL))
);
CREATE INDEX password_reset_user_idx ON namma_devanga_matrimony.member_password_reset_requests(user_id,requested_at DESC);
REVOKE ALL ON namma_devanga_matrimony.member_password_reset_requests FROM PUBLIC,namma_devanga_app,namma_devanga_payment_worker;

CREATE FUNCTION namma_devanga_matrimony.reset_eligible(p_user bigint,p_email text,p_environment text)
 RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM namma_devanga_matrimony.users u
 JOIN namma_devanga_matrimony.member_profiles p USING(user_id)
 WHERE u.user_id=p_user AND u.email=p_email AND u.role='MEMBER' AND u.account_status='ACTIVE'
 AND p.approval_status='APPROVED' AND u.email_verified_at IS NOT NULL AND u.mobile_verified_at IS NOT NULL
 AND p_environment IN ('development','test','production')
 AND (p_environment<>'production' OR (u.email_verification_mode='SMTP' AND u.mobile_verification_mode='SMS')))
$$;
CREATE FUNCTION namma_devanga_matrimony.queue_member_password_reset(p_email text,p_environment text,p_request uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_user bigint;
BEGIN
 SELECT user_id INTO v_user FROM namma_devanga_matrimony.users WHERE email=p_email AND role='MEMBER' FOR UPDATE;
 IF NOT FOUND OR NOT namma_devanga_matrimony.reset_eligible(v_user,p_email,p_environment) THEN RETURN; END IF;
 -- Extra DB-side bound even if more than one app process requests at once.
 IF (SELECT count(*) FROM namma_devanga_matrimony.member_password_reset_requests WHERE user_id=v_user AND requested_at>clock_timestamp()-interval '1 hour')>=3 THEN RETURN; END IF;
 INSERT INTO namma_devanga_matrimony.member_password_reset_requests(request_id,user_id,email,environment) VALUES(p_request,v_user,p_email,p_environment);
 INSERT INTO namma_devanga_matrimony.email_notification_queue(recipient,event_type,event_id)
 VALUES(p_email,'PASSWORD_RESET','password-reset:'||p_request::text);
END $$;

CREATE FUNCTION namma_devanga_matrimony.issue_member_password_reset(p_request uuid,p_email text,p_environment text,p_hash text,p_minutes integer)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r namma_devanga_matrimony.member_password_reset_requests%ROWTYPE;
BEGIN
 IF p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$' OR p_minutes IS NULL OR p_minutes NOT BETWEEN 5 AND 30 THEN RETURN false; END IF;
 SELECT * INTO r FROM namma_devanga_matrimony.member_password_reset_requests WHERE request_id=p_request;
 IF NOT FOUND THEN RETURN false; END IF;
 PERFORM 1 FROM namma_devanga_matrimony.users WHERE user_id=r.user_id FOR UPDATE;
 SELECT * INTO r FROM namma_devanga_matrimony.member_password_reset_requests WHERE request_id=p_request FOR UPDATE;
 IF NOT FOUND OR r.email<>p_email OR r.environment<>p_environment OR r.used_at IS NOT NULL
 OR r.requested_at<clock_timestamp()-interval '30 minutes'
 OR NOT namma_devanga_matrimony.reset_eligible(r.user_id,r.email,r.environment)
 OR NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.email_notification_queue WHERE event_type='PASSWORD_RESET'
  AND recipient=r.email AND event_id='password-reset:'||r.request_id::text AND status='SENDING') THEN RETURN false; END IF;
 UPDATE namma_devanga_matrimony.member_password_reset_requests SET token_hash=p_hash,token_expires_at=clock_timestamp()+make_interval(mins=>p_minutes)
 WHERE request_id=p_request;
 RETURN true;
END $$;

CREATE FUNCTION namma_devanga_matrimony.member_reset_token_valid(p_hash text,p_environment text)
 RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_password_reset_requests r
 WHERE r.token_hash=p_hash AND r.environment=p_environment AND r.used_at IS NULL AND r.token_expires_at>clock_timestamp()
 AND namma_devanga_matrimony.reset_eligible(r.user_id,r.email,r.environment))
$$;
CREATE FUNCTION namma_devanga_matrimony.consume_member_password_reset(p_hash text,p_environment text,p_password_hash text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r namma_devanga_matrimony.member_password_reset_requests%ROWTYPE;
BEGIN
 IF p_password_hash IS NULL OR p_password_hash !~ '^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{128}$' THEN RETURN false; END IF;
 SELECT * INTO r FROM namma_devanga_matrimony.member_password_reset_requests WHERE token_hash=p_hash AND environment=p_environment;
 IF NOT FOUND THEN RETURN false; END IF;
 PERFORM 1 FROM namma_devanga_matrimony.users WHERE user_id=r.user_id FOR UPDATE;
 -- Recheck under user lock; any simultaneous password reset consumes all outstanding credentials.
 SELECT * INTO r FROM namma_devanga_matrimony.member_password_reset_requests WHERE token_hash=p_hash AND environment=p_environment FOR UPDATE;
 IF NOT FOUND OR r.used_at IS NOT NULL OR r.token_expires_at<=clock_timestamp() OR
 NOT namma_devanga_matrimony.reset_eligible(r.user_id,r.email,r.environment) THEN RETURN false; END IF;
 UPDATE namma_devanga_matrimony.users SET password_hash=p_password_hash,updated_at=clock_timestamp()
 WHERE user_id=r.user_id AND role='MEMBER';
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE namma_devanga_matrimony.member_password_reset_requests SET used_at=clock_timestamp() WHERE user_id=r.user_id AND used_at IS NULL;
 UPDATE namma_devanga_matrimony.auth_sessions SET revoked_at=clock_timestamp() WHERE user_id=r.user_id AND revoked_at IS NULL;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.reset_eligible(bigint,text,text),
 namma_devanga_matrimony.queue_member_password_reset(text,text,uuid),
 namma_devanga_matrimony.issue_member_password_reset(uuid,text,text,text,integer),
 namma_devanga_matrimony.member_reset_token_valid(text,text),
 namma_devanga_matrimony.consume_member_password_reset(text,text,text) FROM PUBLIC,namma_devanga_payment_worker;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.queue_member_password_reset(text,text,uuid),
 namma_devanga_matrimony.issue_member_password_reset(uuid,text,text,text,integer),
 namma_devanga_matrimony.member_reset_token_valid(text,text),
 namma_devanga_matrimony.consume_member_password_reset(text,text,text) TO namma_devanga_app;
COMMIT;
