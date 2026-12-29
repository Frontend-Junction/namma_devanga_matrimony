# Batch 7 update — manually create admin, login with email and password

This is an incremental patch to the original Batch 7, not a full backend.
It keeps public member registration, member login and approval workflow intact.
Admin login can now use email/password only; authenticator mode is optional,
server-selected, and remains the safer recommended production option.

## Install

1. Cancel the old create-admin.mjs prompts (Ctrl+C) if still running. If you only
   reached authenticator setup and never typed CREATE after verification, no user
   was inserted. Stop the backend. Back up the development DB and source.
2. Merge the included backend contents with your existing backend folder.
   Only the eight files under src/config and src/modules and the existing test
   script are intentionally updated: auth config, validation, routes, repository,
   service; admin routes, repository, service; test-auth-and-review.mjs.
   Do not overwrite your existing .env, package.json,
   create-admin.mjs or any previous migration. No npm install required.
3. In pgAdmin, as postgres, connect to namma_matrimony. First confirm Batch 7's
   migration 005 has been run:
       SELECT to_regclass('namma_devanga_matrimony.auth_sessions');
   If missing, apply original Batch 7 migration 005 first. Then run exactly once:
       database/migrations/devanga/006_enable_password_only_admin.sql
   Run verification:
       database/verification/006_verify_admin_password_login.sql
   This migration preserves existing users, biodata, photos and notifications.
   It revokes any existing admin sessions, keeps the MFA table and makes
   authenticated admin sessions support either method.
4. In the EXISTING .env add:
       ADMIN_MFA_MODE=password_only
   Preserve JWT_ACCESS_SECRET, other TTLs, OTP, SMS, email and DB configuration.
   ADMIN_TOTP_ENCRYPTION_KEY is optional in password_only mode. Keep it securely
   if valid and needed for existing authenticator credentials. Never reuse a
   disclosed setup seed or encryption/signing key. An unset mode defaults to
   totp (backwards compatible). In totp mode the encryption key is required.

## Create admin manually using pgAdmin

You do not need to run the original create-admin.mjs in password_only mode.
Generate the hash offline with the included helper:
    node scripts/generate-admin-password-hash.mjs
Enter a unique password (minimum 10 characters; prefer 15+ for production)
and confirmation. The helper only prints the salted scrypt hash; it has no DB
connection and inserts nothing. Do not share the hash or password.

Open database/examples/006_create_admin_manually.sql in pgAdmin. Set the admin
email and paste the complete generated hash in the two quoted placeholders.
Execute as postgres once. Existing email duplicates fail safely. Never
store the plaintext password, manually promote members, or publish this SQL
with an actual hash in Git. Do not create an admin via frontend registration.

Verify with:
    SELECT user_id,email,role,account_status
    FROM namma_devanga_matrimony.users WHERE role='ADMIN';

Expected: role ADMIN, account_status ACTIVE. Admin needs no member biodata,
no verified mobile and no OTP proof; admin identity is manually provisioned
by trusted DBA. No new account table is needed.

## Admin UI login

    POST http://localhost:5000/api/v1/auth/admin/login
    Content-Type: application/json
    X-NDM-Client: web

    {"email":"your-admin-email@example.test","password":"your-admin-password"}

Browser uses credentials:"include". No totp key in password_only mode. The
server verifies ADMIN role (not request-specified), ACTIVE status, and hash,
issues existing JWT + HttpOnly refresh cookie. Admin can use /admin/profiles,
protected photos, review and notification queue. Member endpoint and
registration remain unchanged. Existing refresh and logout APIs are unchanged.

Use /admin/login UI route in later React integration, distinct from member
/login. Redirect to /admin/dashboard on successful admin authentication.
Only build admin controls after session response confirms ADMIN. The backend
remains authoritative for all admin authorization. Keep access JWT in memory.

## Test

    node --test tests/auth-admin.test.mjs tests/admin-password-only.test.mjs
    npm run dev
    node scripts/test-auth-and-review.mjs

The updated smoke test prompts for authenticator only in totp mode. Use a
fictional pending Batch 6 profile in development and choose approval/rejection
as before. The test will permanently review the selected test profile.
Run live DB verification locally; automated tests mock DB and do not apply SQL.

## Production security

Password-only mode removes the second factor, which weakens security if an
admin password is stolen. Rate limits, salted scrypt, HTTPS, role checks,
JWT expiry, refresh rotation, logout and audit still apply. Restrict production
admin access with a trusted VPN or reverse-proxy IP allowlist where practical,
use a strong unique password, and monitor login attempts. MFA remains recommended
for public-facing privileged accounts. To restore authenticator use, set
ADMIN_MFA_MODE=totp, configure a valid distinct encryption key, use the original
DBA authenticator provisioning process for admins with enrolled credentials.
Accounts created manually without an MFA seed cannot log in in totp mode;
provision an authenticator-enabled administrator before switching. In either
mode, sessions from the other policy are rejected. Restart backend after changes.
