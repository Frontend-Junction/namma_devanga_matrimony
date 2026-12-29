-- Run as administrator in namma_matrimony.
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'namma_devanga_matrimony'
  AND table_name IN ('users','registration_sessions','otp_verifications','otp_rate_limits')
ORDER BY table_name;

-- Counts only: no passwords, OTP digests, tokens or personal contacts.
SELECT 'users' AS table_name, count(*) FROM namma_devanga_matrimony.users
UNION ALL SELECT 'registration_sessions', count(*) FROM namma_devanga_matrimony.registration_sessions
UNION ALL SELECT 'otp_verifications', count(*) FROM namma_devanga_matrimony.otp_verifications
UNION ALL SELECT 'otp_rate_limits', count(*) FROM namma_devanga_matrimony.otp_rate_limits;

SELECT
  has_column_privilege('namma_devanga_app', 'namma_devanga_matrimony.users','email','INSERT') AS may_insert_member_email,
  has_column_privilege('namma_devanga_app', 'namma_devanga_matrimony.users','role','INSERT') AS may_insert_role,
  has_column_privilege('namma_devanga_app', 'namma_devanga_matrimony.users','account_status','UPDATE') AS may_change_account_status;
-- Expected: true, false, false.
