-- Read-only checks: both insert grants should be true, default false;
-- the existing guarded unlock function must remain executable.
SELECT
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','contact_sharing_enabled','INSERT') AS can_record_opt_in,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','contact_sharing_updated_at','INSERT') AS can_record_consent_time,
 (SELECT column_default FROM information_schema.columns
 WHERE table_schema='namma_devanga_matrimony' AND table_name='member_profiles' AND column_name='contact_sharing_enabled') AS sharing_default,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.unlock_member_contact(bigint,uuid,text,text)','EXECUTE') AS can_use_guarded_unlock;
