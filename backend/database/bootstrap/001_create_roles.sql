-- Run once as a PostgreSQL administrator, connected to the postgres database.
-- No password is stored in this script.
BEGIN;

CREATE ROLE namma_shared_owner
  NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOREPLICATION NOBYPASSRLS;

CREATE ROLE namma_devanga_owner
  NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOREPLICATION NOBYPASSRLS;

-- Initially disabled. Assign a password and enable login in pgAdmin later.
CREATE ROLE namma_devanga_app
  NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOREPLICATION NOBYPASSRLS;

COMMIT;
