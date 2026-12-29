-- Run as DBA. Never displays passwords, hashes or TOTP seeds.
SELECT conname,pg_get_constraintdef(oid)
FROM pg_catalog.pg_constraint
WHERE conrelid='namma_devanga_matrimony.auth_sessions'::regclass
  AND conname='auth_sessions_mfa_admin_only';

-- Both true after migration, direct approval still false.
SELECT has_function_privilege('namma_devanga_app','namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text,boolean)','EXECUTE') AS can_review,
  has_function_privilege('namma_devanga_app','namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text)','EXECUTE') AS original_strict_review,
  has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','approval_status','UPDATE') AS can_directly_approve;

SELECT user_id,email,role,account_status,created_at
FROM namma_devanga_matrimony.users WHERE role='ADMIN';
