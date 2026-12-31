-- Run as DBA connected to namma_matrimony. Read-only. No secrets.
SELECT table_name,column_name,data_type,character_maximum_length,is_nullable
FROM information_schema.columns
WHERE table_schema='namma_devanga_matrimony'
AND (
 (table_name='member_profiles' AND column_name IN ('sub_community','about_me','alternate_contact_number'))
 OR (table_name='member_family' AND column_name IN ('father_bedagu','mother_bedagu'))
 OR (table_name='member_education' AND column_name IN ('employment_sector_id','annual_income_id','citizenship_id'))
 OR (table_name='member_partner_preferences' AND column_name IN ('partner_physical_status_id','partner_nakshatra_id','partner_kuja_dosham_id','partner_citizenship_id','partner_qualification_ids','partner_course_ids'))
 OR table_name='otp_contact_attempts'
) ORDER BY table_name,column_name;

SELECT count(*) AS active_citizenship_options FROM shared.citizenships WHERE is_active;
SELECT count(*) AS active_admin_count FROM namma_devanga_matrimony.users
WHERE role='ADMIN' AND account_status='ACTIVE';
SELECT EXISTS(SELECT 1 FROM namma_devanga_matrimony.users WHERE role='ADMIN') AS admin_exists,
       EXISTS(SELECT 1 FROM namma_devanga_matrimony.admin_setup_gate WHERE code_digest IS NOT NULL AND expires_at>clock_timestamp()) AS valid_setup_available;
SELECT has_function_privilege('namma_devanga_app','namma_devanga_matrimony.create_web_admin(text,text,bytea,bigint,uuid,text)','EXECUTE') AS can_call_guarded_admin_creation,
       has_function_privilege('namma_devanga_app','namma_devanga_matrimony.issue_first_admin_setup_code()','EXECUTE') AS app_can_issue_setup_code,
       has_column_privilege('namma_devanga_app','namma_devanga_matrimony.users','role','INSERT') AS app_can_directly_assign_role;
-- Expected true, false, false in last query.
SELECT count(*) AS existing_profiles_missing_career_options
FROM namma_devanga_matrimony.member_education WHERE annual_income_id IS NULL OR employment_sector_id IS NULL;
-- Existing rows are preserved; members must fill these missing details when editing.
