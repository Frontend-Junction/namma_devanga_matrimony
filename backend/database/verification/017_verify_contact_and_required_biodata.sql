-- Read-only verification. Run after migration 017 in namma_matrimony.
-- Existing incomplete profiles are not modified.
SELECT
 EXISTS(SELECT 1 FROM information_schema.columns
   WHERE table_schema='namma_devanga_matrimony' AND table_name='contact_enquiries'
     AND column_name='email' AND is_nullable='YES') AS contact_email_optional,
 EXISTS(SELECT 1 FROM pg_trigger
   WHERE tgrelid='namma_devanga_matrimony.member_profiles'::regclass
     AND tgname='require_heritage_lifestyle_fields' AND tgenabled IN ('O','A') AND NOT tgisinternal)
   AS required_biodata_trigger_enabled,
 (SELECT count(*) FROM namma_devanga_matrimony.member_profiles
   WHERE rashi_id IS NULL OR eating_habits_id IS NULL OR smoking_habits_id IS NULL OR drinking_habits_id IS NULL)
   AS existing_profiles_missing_required_fields;
