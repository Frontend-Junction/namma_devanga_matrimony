-- Batch 26. Run after 020 on namma_matrimony as PostgreSQL administrator.
-- Registration can record an explicit opt-in atomically. No existing member
-- row is updated. The default remains false and the guarded unlock function
-- continues to enforce membership, quota, target eligibility and sharing.
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'namma_matrimony' THEN
   RAISE EXCEPTION 'Connect to namma_matrimony first.';
 END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;
GRANT INSERT (contact_sharing_enabled, contact_sharing_updated_at)
 ON namma_devanga_matrimony.member_profiles TO namma_devanga_app;
COMMIT;
