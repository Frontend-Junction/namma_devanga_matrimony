-- Run only as PostgreSQL DBA after migration 007. Read-only; no raw secrets.
SELECT table_name FROM information_schema.tables
WHERE table_schema='namma_devanga_matrimony'
  AND table_name IN ('admin_setup_gate','admin_creation_history')
ORDER BY table_name;

-- Expected: true, false, false, false, false, false.
SELECT
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.create_web_admin(text,text,bytea,bigint,uuid,text)','EXECUTE') AS can_call_guarded_creation,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.issue_first_admin_setup_code()','EXECUTE') AS app_can_issue_setup_code,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.admin_setup_gate','SELECT') AS app_can_read_code_digest,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.admin_creation_history','INSERT') AS app_can_directly_write_audit,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.users','role','INSERT') AS app_can_directly_create_admin,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.users','role','UPDATE') AS app_can_promote_user;

SELECT
 EXISTS (SELECT 1 FROM namma_devanga_matrimony.users WHERE role='ADMIN') AS admin_exists,
 (code_digest IS NOT NULL AND expires_at>clock_timestamp()) AS unexpired_setup_code_present,
 expires_at AS setup_valid_until
FROM namma_devanga_matrimony.admin_setup_gate WHERE singleton;
-- No digest is shown. After successful first web creation, code_present is false.

SELECT user_id,email,role,account_status,created_at
FROM namma_devanga_matrimony.users WHERE role='ADMIN' ORDER BY user_id;

SELECT event_id,admin_user_id,created_by_admin_id,creation_method,created_at
FROM namma_devanga_matrimony.admin_creation_history ORDER BY event_id;
