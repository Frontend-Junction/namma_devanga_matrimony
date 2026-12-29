-- Optional daily DBA maintenance. Deletes only old revoked/expired auth sessions
-- and their refresh-token hashes (cascade). Never deletes users/profiles/audit.
BEGIN;
DELETE FROM namma_devanga_matrimony.auth_sessions
WHERE expires_at < clock_timestamp()-interval '7 days'
   OR revoked_at < clock_timestamp()-interval '7 days';
COMMIT;
