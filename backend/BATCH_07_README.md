# Complete Batch 7 — authentication, administrator creation and approval

This supersedes the earlier Batch 7 incremental instructions. Read the root
BATCH_07_SETUP_AND_VALIDATION.md for the consolidated copy, migration, environment,
first-admin UI and validation instructions.

This folder is an incremental patch for an existing Batches 1–6 backend, not a
standalone full server. Keep your existing .env, dependencies, scripts and prior
batch files. The corresponding frontend folder adds the two admin React routes.

Normal local administrator creation takes place at /create-nammaDevanga-admin
(email, password, confirmation only), not in the terminal. Admin sign-in is
/nammaDevanaga-adminDashboard. No public creation link on the signed-out page.
Initial provisioning uses a backend-only code and direct localhost guard.
An existing administrator can create additional administrators through the UI.

API contract: docs/auth-admin-api.md. All three Batch 7 migrations are labeled
005, 006, 007. Run each missing migration only once, in order. Verification SQL
is read-only and can be repeated.

Optional DBA-only offline tools are included solely for trusted recovery or
private first production provisioning (public bootstrap is disabled):
  scripts/create-admin.mjs (TOTP enrollment only; requires TOTP mode)
  scripts/generate-admin-password-hash.mjs and database/examples/006_create_admin_manually.sql
Never use plaintext passwords in SQL. These tools are NOT the normal local
admin-creation workflow. No password reset or member/admin user promotion API
is included. For current React UI keep password_only mode. TOTP mode requires
authenticator enrollment and corresponding separate login UI/API client.
