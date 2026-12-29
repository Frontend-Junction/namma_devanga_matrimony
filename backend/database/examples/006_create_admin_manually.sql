-- Run as PostgreSQL administrator in namma_matrimony AFTER migration 006.
-- Replace both placeholders. Paste the scrypt-v1 hash generated offline;
-- NEVER place the administrator's plaintext password here.
-- Duplicate email fails, and no MEMBER account can be promoted by this script.
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
DO $$
DECLARE
  v_email text := lower(btrim('REPLACE_WITH_ADMIN_EMAIL'));
  v_hash text := 'REPLACE_WITH_GENERATED_HASH';
BEGIN
  IF current_database() <> 'namma_matrimony' THEN
    RAISE EXCEPTION 'Connect to namma_matrimony first.';
  END IF;
  IF v_email NOT LIKE '%@%.%' OR length(v_email)>254 THEN
    RAISE EXCEPTION 'Replace admin email placeholder.';
  END IF;
  IF v_hash !~ '^scrypt-v1[$][0-9a-f]{32}[$][0-9a-f]{128}$' THEN
    RAISE EXCEPTION 'Replace hash placeholder with generated scrypt-v1 hash.';
  END IF;
  INSERT INTO namma_devanga_matrimony.users (email,password_hash,role,account_status)
    VALUES (v_email,v_hash,'ADMIN','ACTIVE');
END $$;
COMMIT;
