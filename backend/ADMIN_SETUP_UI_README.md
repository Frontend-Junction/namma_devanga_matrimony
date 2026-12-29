# Namma Devanga Matrimony — local administrator setup UI

Incremental addition to Batch 7's **Admin Login Update**. No existing file is replaced.

## Requirements
- Apply original Batch 7 and the password-only Admin Login Update, including migration
  006_enable_password_only_admin.sql, if not already applied.
- Existing backend/.env must include ADMIN_MFA_MODE=password_only and its valid
  JWT_ACCESS_SECRET, OTP_HMAC_SECRET, database settings and any existing configuration.
  Do not replace the .env or change member settings.
- Existing Node 22+ and installed backend dependencies. No new package required.

## Install and run
Merge the backend folder from this archive into your existing project. No SQL
or manual hash generation is required once migration 006 is applied.

From the existing backend directory, run:

    node scripts/admin-setup-ui.mjs

1. Press Enter for the PostgreSQL owner username postgres (or type the real owner username).
2. Enter that PostgreSQL account's password, not the matrimony admin password.
   The password entry is hidden. The restricted application role cannot provision admins.
3. Open the complete private localhost URL printed in the terminal.
4. Enter the desired admin email and password (minimum 10 characters, max 128 UTF-8 bytes)
   and confirm the password. Select Create administrator.
5. After success the browser confirms the account and the local server exits.
   Run the command again for another administrator or choose Reset password
   to change an existing administrator's password. Reset revokes all existing
   sessions for that account, leaves its status unchanged, and refuses members.

Optional: add an entry to the existing package.json scripts object:
    "admin:setup": "node scripts/admin-setup-ui.mjs"
Then use npm run admin:setup. Do not replace package.json.

## Verification
Run:
    node --test tests/admin-setup-ui.test.mjs
The tests use a mock database, not live records. For DB verification in pgAdmin:
    SELECT user_id, email, role, account_status
    FROM namma_devanga_matrimony.users WHERE role='ADMIN';
The ADMIN row should be ACTIVE for newly created accounts. Password hashes are
handled by the existing scrypt helper. Never persist plaintext passwords or
paste the private setup link into chat.

The website's future /admin/login page uses the existing API:
    POST /api/v1/auth/admin/login
    Content-Type: application/json
    X-NDM-Client: web
    {"email":"your-admin-email","password":"your-chosen-password"}
Include credentials in the browser request. This tool is not the website login page.

## Access and safety
The setup tool runs only while requested, on 127.0.0.1 at a random port, with a
random single-run key, same-origin checks, and a ten-minute lifetime. It is NOT
registered with the public Express server or intended for port forwarding.
Do not deploy or expose this local utility publicly. Use only a trusted operator
computer. It requires a DB owner connection and respects existing auth mode.
Remote DB connections require DB_SSL=true and a trusted certificate. For
production, MFA remains recommended for administrators; password-only weakens
protection against stolen credentials. The setup tool refuses TOTP mode, so it
cannot create an account that silently bypasses required enrollment. Production
password-only use requires explicit terminal confirmation.
