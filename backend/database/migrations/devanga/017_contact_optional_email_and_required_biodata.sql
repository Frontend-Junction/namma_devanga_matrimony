-- Run once as DBA after Batch 16, connected to namma_matrimony.
-- Stop the API and workers and take a backup before applying.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'namma_matrimony' OR
    to_regclass('namma_devanga_matrimony.contact_enquiries') IS NULL OR
    to_regclass('namma_devanga_matrimony.admin_profile_totals') IS NULL THEN
   RAISE EXCEPTION 'Connect to namma_matrimony and complete migration 016 first.';
 END IF;
 IF to_regprocedure('namma_devanga_matrimony.require_heritage_lifestyle_fields()') IS NOT NULL THEN
   RAISE EXCEPTION 'Migration 017 already installed; run its verification instead.';
 END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;

-- The existing valid-email CHECK rejects invalid non-NULL addresses,
-- but accepts SQL NULL. No historical contact data is rewritten.
ALTER TABLE namma_devanga_matrimony.contact_enquiries
 ALTER COLUMN email DROP NOT NULL;

-- Require new registrations and submitted profile edits to supply these
-- values. An existing profile can be reviewed/approved or otherwise updated
-- without inventing answers. The existing profile-edit function explicitly
-- updates these four columns, so it is checked even for legacy profiles.
CREATE FUNCTION namma_devanga_matrimony.require_heritage_lifestyle_fields()
 RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.rashi_id IS NULL OR NEW.eating_habits_id IS NULL OR
    NEW.smoking_habits_id IS NULL OR NEW.drinking_habits_id IS NULL THEN
  RAISE EXCEPTION 'Raashi and all lifestyle selections are required.' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER require_heritage_lifestyle_fields
 BEFORE INSERT OR UPDATE OF rashi_id,eating_habits_id,smoking_habits_id,drinking_habits_id
 ON namma_devanga_matrimony.member_profiles
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.require_heritage_lifestyle_fields();
REVOKE ALL ON FUNCTION namma_devanga_matrimony.require_heritage_lifestyle_fields() FROM PUBLIC,namma_devanga_app;
COMMIT;
