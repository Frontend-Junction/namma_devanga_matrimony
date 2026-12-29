-- Run once as PostgreSQL administrator in namma_matrimony after Batch 4.
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'namma_matrimony' THEN
    RAISE EXCEPTION 'Connect to namma_matrimony first.';
  END IF;
END;
$$;
SET LOCAL ROLE namma_devanga_owner;

CREATE TABLE namma_devanga_matrimony.users (
  user_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email varchar(254) NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND email <> ''),
  mobile varchar(13) UNIQUE CHECK (mobile ~ '^\+91[6-9][0-9]{9}$'),
  password_hash text NOT NULL CHECK (length(password_hash) > 0),
  email_verified_at timestamptz,
  mobile_verified_at timestamptz,
  email_verification_mode varchar(10) CHECK (email_verification_mode IN ('SMTP','DEV')),
  mobile_verification_mode varchar(10) CHECK (mobile_verification_mode IN ('SMS','DEV')),
  role varchar(10) NOT NULL DEFAULT 'MEMBER' CHECK (role IN ('MEMBER','ADMIN')),
  account_status varchar(12) NOT NULL DEFAULT 'ACTIVE'
    CHECK (account_status IN ('ACTIVE','SUSPENDED','DISABLED')),
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((email_verified_at IS NULL) = (email_verification_mode IS NULL)),
  CHECK ((mobile_verified_at IS NULL) = (mobile_verification_mode IS NULL)),
  CHECK (mobile_verified_at IS NULL OR mobile IS NOT NULL),
  CHECK (role <> 'MEMBER' OR
         (mobile IS NOT NULL AND email_verified_at IS NOT NULL AND mobile_verified_at IS NOT NULL))
);

CREATE TABLE namma_devanga_matrimony.registration_sessions (
  session_id uuid PRIMARY KEY,
  token_hash char(64) NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  email varchar(254) CHECK (email = lower(btrim(email)) AND email <> ''),
  mobile varchar(13) CHECK (mobile ~ '^\+91[6-9][0-9]{9}$'),
  email_verified_at timestamptz,
  mobile_verified_at timestamptz,
  email_verification_mode varchar(10) CHECK (email_verification_mode IN ('SMTP','DEV')),
  mobile_verification_mode varchar(10) CHECK (mobile_verification_mode IN ('SMS','DEV')),
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK ((email_verified_at IS NULL) = (email_verification_mode IS NULL)),
  CHECK ((mobile_verified_at IS NULL) = (mobile_verification_mode IS NULL)),
  CHECK (email_verified_at IS NULL OR email IS NOT NULL),
  CHECK (mobile_verified_at IS NULL OR mobile IS NOT NULL),
  CHECK (consumed_at IS NULL OR (email_verified_at IS NOT NULL AND mobile_verified_at IS NOT NULL))
);
CREATE INDEX registration_sessions_expiry_idx
  ON namma_devanga_matrimony.registration_sessions (expires_at);

-- Exactly one current challenge per session and channel.
-- Resending replaces the prior challenge; terminal challenges lose their digest.
CREATE TABLE namma_devanga_matrimony.otp_verifications (
  otp_id uuid PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES namma_devanga_matrimony.registration_sessions(session_id) ON DELETE CASCADE,
  channel varchar(6) NOT NULL CHECK (channel IN ('email','mobile')),
  destination varchar(254) NOT NULL,
  otp_digest char(64) CHECK (otp_digest ~ '^[0-9a-f]{64}$'),
  delivery_mode varchar(10) NOT NULL CHECK (
    (channel = 'email' AND delivery_mode IN ('SMTP','DEV')) OR
    (channel = 'mobile' AND delivery_mode IN ('SMS','DEV'))
  ),
  status varchar(10) NOT NULL CHECK (status IN ('PENDING','SENT','FAILED','VERIFIED','EXPIRED','LOCKED')),
  attempt_count smallint NOT NULL DEFAULT 0 CHECK (attempt_count BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at timestamptz NOT NULL,
  sent_at timestamptz,
  verified_at timestamptz,
  UNIQUE(session_id, channel),
  CHECK (expires_at > created_at),
  CHECK ((status IN ('PENDING','SENT')) = (otp_digest IS NOT NULL)),
  CHECK ((status = 'VERIFIED') = (verified_at IS NOT NULL))
);

-- Persistent fixed-window abuse and delivery-budget counters.
CREATE TABLE namma_devanga_matrimony.otp_rate_limits (
  scope varchar(50) NOT NULL,
  subject_hash char(64) NOT NULL CHECK (subject_hash ~ '^[0-9a-f]{64}$'),
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0),
  PRIMARY KEY(scope, subject_hash, window_start)
);
CREATE INDEX otp_rate_limits_cleanup_idx ON namma_devanga_matrimony.otp_rate_limits(window_start);

GRANT SELECT, INSERT, UPDATE ON namma_devanga_matrimony.registration_sessions TO namma_devanga_app;
GRANT SELECT, INSERT, UPDATE ON namma_devanga_matrimony.otp_verifications TO namma_devanga_app;
GRANT SELECT, INSERT, UPDATE ON namma_devanga_matrimony.otp_rate_limits TO namma_devanga_app;

-- Account helper for the later atomic Biodata submission. No public account-create endpoint yet.
GRANT SELECT ON namma_devanga_matrimony.users TO namma_devanga_app;
GRANT INSERT (email, mobile, password_hash, email_verified_at, mobile_verified_at,
              email_verification_mode, mobile_verification_mode)
  ON namma_devanga_matrimony.users TO namma_devanga_app;
GRANT USAGE ON SEQUENCE namma_devanga_matrimony.users_user_id_seq TO namma_devanga_app;

COMMIT;
