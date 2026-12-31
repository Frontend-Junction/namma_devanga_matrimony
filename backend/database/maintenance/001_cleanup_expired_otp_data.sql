-- Optional maintenance: run as administrator in namma_matrimony.
-- Deletes only expired temporary registration data and old rate-limit buckets.
-- Does not delete real user accounts. Parent deletion cascades to OTP challenges.
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'namma_matrimony' THEN
    RAISE EXCEPTION 'Connect to namma_matrimony first.';
  END IF;
END;
$$;
DELETE FROM namma_devanga_matrimony.registration_sessions
WHERE expires_at < CURRENT_TIMESTAMP - interval '24 hours';
DELETE FROM namma_devanga_matrimony.otp_rate_limits
WHERE window_start < CURRENT_TIMESTAMP - interval '48 hours';
DELETE FROM namma_devanga_matrimony.otp_contact_attempts WHERE expires_at < CURRENT_TIMESTAMP;
COMMIT;
