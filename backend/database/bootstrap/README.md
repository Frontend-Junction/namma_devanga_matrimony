# Batch 3 — PostgreSQL bootstrap

Use these scripts once for a NEW dedicated database on your local PostgreSQL server.
Do not run against an existing populated database or on an unrelated server.
If a role, database or schema already exists, stop and inspect it rather than
dropping it or replacing its permissions.

## Run in pgAdmin as postgres (or a superuser)
1. Open Query Tool on the existing postgres database.
2. Run 001_create_roles.sql.
3. Run 002_create_database.sql separately with auto-commit on.
4. Refresh Databases. Open a NEW Query Tool on namma_matrimony.
5. Run 003_create_schemas_and_permissions.sql.
6. Under server > Login/Group Roles, refresh and open namma_devanga_app Properties.
   In Definition, set a strong unique password. In Privileges, set Can login? to Yes.
   Leave superuser, create database, create role and other elevated privileges off.
   Save. Do not store the password in SQL files or Git.
7. In the namma_matrimony Query Tool, run 004_verify_setup.sql. The final result grid
   should show PASS on every permission check. The app role should be the only
   role among these three that can log in, and the DB encoding should be UTF8.
8. Update backend/.env with the same password as DB_PASSWORD (quote the value
   following dotenv syntax if needed). Verify DB_NAME=namma_matrimony,
   DB_SCHEMA=namma_devanga_matrimony, DB_USER=namma_devanga_app and DB_SSL=false
   for the local setup.
9. Run npm run db:check from backend/. Then start/restart npm run dev and visit
   http://localhost:5000/api/v1/health/database.

## Role ownership and migration convention
- namma_shared_owner: non-login owner of shared master data.
- namma_devanga_owner: non-login owner of Devanga tables.
- namma_devanga_app: least-privilege runtime login; no schema creation privileges.

Future shared migrations must run as the shared owner (SET ROLE inside the
migration); future community migrations as the appropriate community owner.
Runtime permissions for community tables and their identity sequences will be
granted individually by the migrations. The app never uses the administrator
password. Fully qualify repository table names (for example shared.states and
namma_devanga_matrimony.member_profiles after those tables are created).

These scripts do not create master tables or member data. Future communities
will receive separate schemas and runtime roles, without changing the Devanga
backend. This database-specific setup does not change other databases' privileges.
