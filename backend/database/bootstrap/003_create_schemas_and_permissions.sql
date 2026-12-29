-- Open a NEW query tool connected to namma_matrimony as the administrator.
-- Intended for a new, dedicated database. Run once.
BEGIN;

DO $$
BEGIN
  IF current_database() <> 'namma_matrimony' THEN
    RAISE EXCEPTION 'Connect to namma_matrimony before running this script.';
  END IF;
END;
$$;

CREATE SCHEMA shared AUTHORIZATION namma_shared_owner;
CREATE SCHEMA namma_devanga_matrimony AUTHORIZATION namma_devanga_owner;

-- Restrict access in this database; future community roles need explicit grants.
REVOKE ALL PRIVILEGES ON DATABASE namma_matrimony FROM PUBLIC;
GRANT CONNECT ON DATABASE namma_matrimony TO namma_devanga_app;

REVOKE ALL PRIVILEGES ON SCHEMA public FROM PUBLIC;
REVOKE ALL PRIVILEGES ON SCHEMA shared FROM PUBLIC;
REVOKE ALL PRIVILEGES ON SCHEMA namma_devanga_matrimony FROM PUBLIC;

-- App may use schemas but cannot create objects in either.
GRANT USAGE ON SCHEMA shared TO namma_devanga_app;
GRANT USAGE ON SCHEMA namma_devanga_matrimony TO namma_devanga_app;

-- Shared lookup access is read-only for the runtime application.
GRANT SELECT ON ALL TABLES IN SCHEMA shared TO namma_devanga_app;

-- The migration owner can create foreign keys to shared master tables.
GRANT USAGE ON SCHEMA shared TO namma_devanga_owner;
GRANT SELECT, REFERENCES ON ALL TABLES IN SCHEMA shared
  TO namma_devanga_owner;

-- Apply these grants to future tables created by the shared owner.
ALTER DEFAULT PRIVILEGES FOR ROLE namma_shared_owner IN SCHEMA shared
  GRANT SELECT ON TABLES TO namma_devanga_app;

ALTER DEFAULT PRIVILEGES FOR ROLE namma_shared_owner IN SCHEMA shared
  GRANT SELECT, REFERENCES ON TABLES TO namma_devanga_owner;

-- New functions/procedures are not automatically executable by everyone.
ALTER DEFAULT PRIVILEGES FOR ROLE namma_shared_owner
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE namma_devanga_owner
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Application queries must use explicit schema-qualified table names.
ALTER ROLE namma_devanga_app IN DATABASE namma_matrimony
  SET search_path TO pg_catalog;

-- Tenant table and sequence permissions will be granted per table
-- in each upcoming migration, rather than granting blanket write access.

COMMIT;
