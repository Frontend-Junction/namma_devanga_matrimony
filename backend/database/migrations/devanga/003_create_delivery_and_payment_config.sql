-- Connect to namma_matrimony as PostgreSQL administrator; run AFTER 002.
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'namma_matrimony' THEN
    RAISE EXCEPTION 'Connect to namma_matrimony first.';
  END IF;
END;
$$;
SET LOCAL ROLE namma_devanga_owner;

-- Quota counts reserved attempts, not just successful deliveries.
CREATE TABLE namma_devanga_matrimony.delivery_attempts (
  attempt_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  channel varchar(5) NOT NULL CHECK (channel IN ('email','sms')),
  category varchar(12) NOT NULL CHECK (category IN ('SECURITY','NOTIFICATION')),
  status varchar(8) NOT NULL DEFAULT 'RESERVED' CHECK (status IN ('RESERVED','ACCEPTED','FAILED')),
  reserved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz,
  CHECK (channel <> 'sms' OR category = 'SECURITY'),
  CHECK ((status = 'RESERVED') = (completed_at IS NULL))
);
CREATE INDEX delivery_attempts_window_idx ON namma_devanga_matrimony.delivery_attempts(channel,reserved_at);
GRANT SELECT, INSERT, UPDATE ON namma_devanga_matrimony.delivery_attempts TO namma_devanga_app;
GRANT USAGE ON SEQUENCE namma_devanga_matrimony.delivery_attempts_attempt_id_seq TO namma_devanga_app;

-- The queue payload contains only a recipient and a trusted event identifier.
-- Templates are server-owned; no OTP or payment credential is stored here.
CREATE TABLE namma_devanga_matrimony.email_notification_queue (
  notification_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recipient varchar(254) NOT NULL CHECK (recipient = lower(btrim(recipient)) AND recipient <> ''),
  event_type varchar(30) NOT NULL CHECK (event_type IN (
    'PROFILE_APPROVED','PROFILE_REJECTED','INTEREST_RECEIVED','INTEREST_ACCEPTED',
    'PAYMENT_SUCCESS','PAYMENT_FAILED','PLAN_EXPIRING_7D','PLAN_EXPIRING_1D','PLAN_EXPIRED'
  )),
  event_id varchar(150) NOT NULL CHECK (event_id <> ''),
  interest_day date,
  status varchar(10) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING','SENDING','SENT','SIMULATED','FAILED','SKIPPED')),
  available_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  claimed_at timestamptz,
  completed_at timestamptz,
  UNIQUE(event_type,event_id,recipient),
  CHECK ((event_type = 'INTEREST_RECEIVED') = (interest_day IS NOT NULL))
);
CREATE UNIQUE INDEX one_interest_email_per_day_idx
  ON namma_devanga_matrimony.email_notification_queue(recipient,interest_day)
  WHERE event_type = 'INTEREST_RECEIVED';
CREATE INDEX email_notification_pending_idx
  ON namma_devanga_matrimony.email_notification_queue(available_at,notification_id)
  WHERE status = 'PENDING';
GRANT SELECT, INSERT, UPDATE ON namma_devanga_matrimony.email_notification_queue TO namma_devanga_app;
GRANT USAGE ON SEQUENCE namma_devanga_matrimony.email_notification_queue_notification_id_seq TO namma_devanga_app;

-- Payment accounts describe approved merchant gateway accounts only.
-- Never store PIN, account number, card details, API keys or webhook secrets.
-- An account_code maps to a server env var PAYMENT_ACCOUNT_<ACCOUNT_CODE>.
CREATE TABLE namma_devanga_matrimony.payment_gateway_accounts (
  payment_account_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_code varchar(40) NOT NULL UNIQUE CHECK (account_code ~ '^[A-Z][A-Z0-9_]{0,39}$'),
  display_name varchar(100) NOT NULL CHECK (btrim(display_name) <> ''),
  provider_code varchar(40) NOT NULL CHECK (provider_code ~ '^[A-Z][A-Z0-9_]{0,39}$'),
  environment varchar(4) NOT NULL CHECK (environment IN ('test','live')),
  merchant_reference varchar(150),
  is_enabled boolean NOT NULL DEFAULT false,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (NOT is_primary OR is_enabled)
);
-- At most one primary per environment. Zero means payment creation must fail closed.
CREATE UNIQUE INDEX payment_one_primary_per_env_idx
  ON namma_devanga_matrimony.payment_gateway_accounts(environment) WHERE is_primary;
GRANT SELECT ON namma_devanga_matrimony.payment_gateway_accounts TO namma_devanga_app;

-- Owner-only switch, atomic even with concurrent administrator changes.
CREATE FUNCTION namma_devanga_matrimony.set_primary_payment_account(p_environment text, p_account_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $$
BEGIN
  IF p_environment NOT IN ('test','live') THEN
    RAISE EXCEPTION 'Invalid payment environment.';
  END IF;
  LOCK TABLE namma_devanga_matrimony.payment_gateway_accounts IN SHARE ROW EXCLUSIVE MODE;
  IF NOT EXISTS (SELECT 1 FROM namma_devanga_matrimony.payment_gateway_accounts
      WHERE environment=p_environment AND account_code=p_account_code AND is_enabled) THEN
    RAISE EXCEPTION 'Account not found or disabled.';
  END IF;
  UPDATE namma_devanga_matrimony.payment_gateway_accounts
    SET is_primary=false, updated_at=clock_timestamp()
    WHERE environment=p_environment AND is_primary AND account_code<>p_account_code;
  UPDATE namma_devanga_matrimony.payment_gateway_accounts
    SET is_primary=true, updated_at=clock_timestamp()
    WHERE environment=p_environment AND account_code=p_account_code;
END;
$$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.set_primary_payment_account(text,text) FROM PUBLIC, namma_devanga_app;
COMMIT;
