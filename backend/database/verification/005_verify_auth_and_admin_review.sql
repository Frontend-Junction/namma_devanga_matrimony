-- Run as DBA. No credentials, password hashes, refresh hashes or PII are displayed.
SELECT table_name FROM information_schema.tables
WHERE table_schema='namma_devanga_matrimony' AND table_name IN
 ('auth_sessions','auth_refresh_tokens','admin_mfa_credentials','profile_review_history')
ORDER BY table_name;

-- Expect true, true, false, false, false, false, true.
SELECT
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.auth_sessions','session_id','INSERT') AS can_create_session,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.auth_sessions','revoked_at','UPDATE') AS can_revoke_session,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.users','role','INSERT') AS can_create_admin_directly,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.users','role','UPDATE') AS can_promote_directly,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','approval_status','UPDATE') AS can_directly_approve,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.profile_review_history','INSERT') AS can_directly_write_audit,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text)','EXECUTE') AS can_call_review;

SELECT approval_status,count(*) FROM namma_devanga_matrimony.member_profiles GROUP BY approval_status ORDER BY approval_status;
SELECT event_type,status,count(*) FROM namma_devanga_matrimony.email_notification_queue
WHERE event_type IN ('PROFILE_APPROVED','PROFILE_REJECTED') GROUP BY event_type,status ORDER BY event_type,status;
SELECT count(*) AS provisioned_admins, count(m.user_id) AS admins_with_totp
FROM namma_devanga_matrimony.users u
LEFT JOIN namma_devanga_matrimony.admin_mfa_credentials m USING (user_id) WHERE u.role='ADMIN';
