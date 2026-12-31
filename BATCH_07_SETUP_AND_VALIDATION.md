# Namma Devanga Matrimony — COMPLETE BATCH 7 (consolidated)

This is one incremental Batch 7 package for the existing Batches 1–6 project.
It replaces all earlier Batch 7 ZIPs, including admin password-only login, admin
web routes and removal of the setup-code field. Do NOT install the old patches
again. It is not a replacement for the entire source tree, nor a standalone app.

## 1. Scope

Implemented:
- Backend approved-member email/password login, administrator email/password
  login (optional TOTP mode on backend), JWT access, refresh rotation and logout.
- Admin profile list, details/protected photos, approve/reject and audit history.
- Approval/rejection email queued atomically through existing Batch 5 service.
- Admin UI at /nammaDevanaga-adminDashboard and /create-nammaDevanga-admin.
  Create fields: email, password (10+ characters), confirmation. NO setup-code
  field or Create Admin link on signed-out admin login. An existing ADMIN can
  create other administrators after sign-in. First admin uses a backend-only
  one-time authorization permitted only on direct trusted localhost.
- Distinct admin layout and responsive scoped styling. Existing member routes
  and website layout unchanged.

Not included: full admin profile-review UI, member React login/backend wiring,
member browsing/search/matches/favorites/interests persistence, payment
gateway implementation, password reset, edit-profile review workflows. Admin
login UI is real; member APIs are real but earlier demo React member components
remain as they were. Admin UI keeps access token in browser memory; reload or
access-token expiry requires sign-in again. The existing backend refresh API
is available for later integration.

## 2. Copy safely

1. Stop the running development servers. Back up source and the development DB.
   Do not commit .env, password hashes, setup codes or other real secrets.
2. Extract this ZIP. Merge its backend and frontend folder CONTENTS into
   D:\Matrimony_Websites\Github\namma_devanga_matrimony\backend and frontend.
   Replace overlapping files in this package; keep everything not supplied.
   Do not replace the entire backend/frontend directories.
3. Preserve all Batches 1–6 files, existing real .env, .env.example,
   .env.production.example, package.json, package-lock.json, npm scripts/store,
   existing React navbar and biodata components. No new npm dependencies are
   needed if earlier batches are installed. Run npm install in each project only
   if your existing dependencies are missing.
4. The two supplied complete route index files preserve the last known routes.
   If you added your own custom routes, MERGE these isolated changes instead.

backend/src/routes/index.js (imports + mounts before export):
    import authRoutes from "../modules/auth/auth.routes.js";
    import adminRoutes from "../modules/admin/admin.routes.js";
    import adminCreationRoutes from "../modules/admin/adminCreation.routes.js";

    router.use("/auth", authRoutes);
    router.use("/admin", adminCreationRoutes);
    router.use("/admin", adminRoutes);

Do not duplicate existing mounts. Creation router MUST appear before the existing
admin router's global authentication guard.

frontend/src/routes/AppRoutes.jsx: add Suspense to react import if missing, add:
    import AdminPortalLayout, { ADMIN_LOGIN_PATH, ADMIN_CREATE_PATH } from "../pages/Admin/AdminPortalLayout";

    const AdminLogin = lazy(() => import("../pages/Admin/AdminLogin"));
    const CreateAdmin = lazy(() => import("../pages/Admin/CreateAdmin"));

Inside <Routes>, outside your existing public/member layouts:
    <Route element={<Suspense fallback={<div role="status">Loading admin portal…</div>}><AdminPortalLayout /></Suspense>}>
      <Route path={ADMIN_LOGIN_PATH} element={<AdminLogin />} />
      <Route path={ADMIN_CREATE_PATH} element={<CreateAdmin />} />
    </Route>

Exact route spellings: /nammaDevanaga-adminDashboard and /create-nammaDevanga-admin.
No router basename changes. Production frontend hosting needs a SPA fallback for
these direct routes; NOT for /api/v1 requests.

## 3. Database: check which migrations are already installed

Open pgAdmin Query Tool connected to **namma_matrimony** as the PostgreSQL DBA.
Never run schema changes using the restricted application role.
Check:
```sql
SELECT current_database() AS database_name,
  to_regclass('namma_devanga_matrimony.users') AS users_table,
  to_regclass('namma_devanga_matrimony.member_profiles') AS profiles_table,
  to_regclass('namma_devanga_matrimony.auth_sessions') AS batch7_005,
  to_regprocedure('namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text,boolean)') AS batch7_006,
  to_regclass('namma_devanga_matrimony.admin_setup_gate') AS batch7_007;
```
users_table and profiles_table must be non-null (Batch 6). If missing, finish
the earlier batches first. For each missing Batch 7 result run the corresponding
migration once, in order:
1. backend/database/migrations/devanga/005_create_auth_and_admin_review.sql
2. backend/database/migrations/devanga/006_enable_password_only_admin.sql
3. backend/database/migrations/devanga/007_admin_web_creation.sql

The migration files are unchanged from their prior releases. Do not rerun
already applied migration files. If checks are inconsistent/partial, stop and
inspect before applying another migration. No DROP or recreation of existing
profile tables is necessary. Migration 006 revokes existing admin sessions.

Run all three READ-ONLY verification files (safe to repeat):
- database/verification/005_verify_auth_and_admin_review.sql:
  four auth/review tables and privileges true,true,false,false,false,false,true.
- database/verification/006_verify_admin_password_login.sql:
  auth_sessions_mfa_admin_only constraint and privilege results true,true,false.
- database/verification/007_verify_admin_web_creation.sql:
  admin_setup_gate and admin_creation_history, results true,false,false,false,false,false.

New Batch 7 tables:
  auth_sessions, auth_refresh_tokens, admin_mfa_credentials,
  profile_review_history, admin_setup_gate, admin_creation_history.
Existing users, member_profiles and email_notification_queue remain the
authoritative records. No separate admin password table or plaintext password.

## 4. Existing backend/.env

Merge keys with backend/.env.batch7.example. Keep your original database and
provider settings, including actual DB_PASSWORD and OTP_HMAC_SECRET.
For local validation:
```env
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:5173
EMAIL_MODE=console
SMS_MODE=console
JWT_ACCESS_SECRET=<your existing unique 64-hex-character secret>
JWT_ACCESS_TTL_MINUTES=15
MEMBER_SESSION_TTL_DAYS=7
ADMIN_SESSION_TTL_MINUTES=120
ADMIN_MFA_MODE=password_only
ADMIN_BOOTSTRAP_ENABLED=false
ADMIN_BOOTSTRAP_CODE=
```
Do not paste the literal angle-bracket placeholder as a secret. Generate a
fresh secret locally if missing or previously exposed:
    node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
Use a distinct value from OTP_HMAC_SECRET and ADMIN_TOTP_ENCRYPTION_KEY. Keep
valid encryption keys for existing enrolled TOTP accounts; in password_only
mode the TOTP key is optional. Never share actual secrets or codes. If rotating
a compromised signing key, revoke affected existing refresh sessions via DBA
too. Different actual secrets and data for development and production.

The existing frontend service uses VITE_API_BASE_URL if set, otherwise it
defaults to http://localhost:5000/api/v1 in dev. If your API port differs, set
the following in existing frontend/.env (public API URL, not a secret):
    VITE_API_BASE_URL=http://localhost:5000/api/v1
Use the actual port. Do not put an admin setup code in a VITE_ variable.

## 5. Create your first admin from UI (localhost only)

Skip this section if you already have an ACTIVE admin and know its password.
Do not create a duplicate and do not enable bootstrap. If you have a suspended
admin or no usable admin credentials, contact trusted DBA for recovery.

In pgAdmin as DBA, run the SINGLE statement below in namma_matrimony:
```sql
SELECT * FROM namma_devanga_matrimony.issue_first_admin_setup_code();
```
This is a one-time authorization, not an account insertion. Copy its 64-character
setup_code privately from Data Output into existing backend/.env:
    ADMIN_BOOTSTRAP_ENABLED=true
    ADMIN_BOOTSTRAP_CODE=<paste private code here>
The code is valid for 24 hours; reissuing invalidates an earlier code and is
possible only while no admin exists. Never share it or commit it.

From backend: npm run db:check, then npm run dev.
From frontend: npm run dev.
(These only start your normal servers; no terminal administrator creation script.)
Use the configured local frontend origin (default http://localhost:5173).
Open:
    http://localhost:5173/create-nammaDevanga-admin

Enter email, password and confirmation. Use unique email not belonging to a member;
minimum 10 characters, preferably longer, and max 128 UTF-8 bytes. The form has
NO setup-code field. The server sends the code digest via its own connection
to PostgreSQL; it never sends the code to the browser. Successful creation adds
an ACTIVE ADMIN, creation history event and consumes the one-time code atomically.
First setup is allowed only from direct localhost in development; do not use a
public tunnel, forwarded proxy/mismatching Origin, or a production endpoint.

Open http://localhost:5173/nammaDevanaga-adminDashboard and sign in.
After first success set ADMIN_BOOTSTRAP_ENABLED=false; remove
ADMIN_BOOTSTRAP_CODE from .env and restart the backend. To create further admins,
sign in and use the authenticated Create administrator action. Do not navigate
by doing a full page refresh when signed in; this intentionally clears in-memory
login state. No new setup code is required for further admin creation.

## 6. Validate code and UI

In backend terminal:
```bat
node --test tests/auth-admin.test.mjs tests/admin-password-only.test.mjs tests/admin-web-creation.test.mjs
```
Expected 30/30 passed. For full regression (includes earlier files from Batches 4–6):
```bat
node --test tests/masters.test.mjs tests/otp.test.mjs tests/delivery.test.mjs tests/biodata.test.mjs tests/auth-admin.test.mjs tests/admin-password-only.test.mjs tests/admin-web-creation.test.mjs
```
Expected 61/61 passed with the earlier test files. Use existing project build command in frontend (normally npm run build). All
checks should succeed. Then start servers. Verify GET
http://localhost:5000/api/v1/health (200) and /health/database (200).
Use desktop/mobile browser sizes and refresh both separate admin routes.
Existing home, member/login, browse and biodata pages should not be changed.

UI test checklist:
- [ ] Create form shows exactly email, password and confirmation (no setup code).
- [ ] Password <10 characters and mismatched confirmation rejected.
- [ ] First local web creation succeeds if no ADMIN exists and setup enabled.
- [ ] After first creation a direct signed-out second attempt fails.
- [ ] Login card shows no Create Admin link, incorrect password fails, correct
      ADMIN email/password succeeds; member credentials cannot sign in as admin.
- [ ] Signed-in administrator may create a second unique admin; duplicate email
      cannot change member role or overwrite an existing account.
- [ ] Logout clears session; signed-out administrator routes remain protected.
- [ ] Refresh shows sign-in again (expected: access token held only in memory).
- [ ] On pgAdmin verification 007, role=ADMIN, account_status=ACTIVE; first web
      creation method FIRST_ADMIN_SETUP, subsequent ADMIN_SESSION; no active
      bootstrap code remains after initial success.

For live API/DB validation use only isolated development data.

## 7. Validate pending member / approval / rejection end-to-end

Keep EMAIL_MODE=console, SMS_MODE=console and PROFILE_APPROVED and
PROFILE_REJECTED enabled in EMAIL_NOTIFICATION_EVENTS. Restart the actual local
backend so no external SMS/email can be sent. Don't use real contact numbers.

Use an existing fictional PENDING Batch 6 profile with console verification.
If you need one, use the previously supplied Batch 6 registration test (not
included or changed in this archive):
```bat
node scripts/test-biodata-registration.mjs "D:\Photos\test.jpg"
```
Supply a harmless JPG/PNG file, a fictional unused @example.test email and unused
test-format mobile. Copy OTPs from server console. Store the resulting NDM ID
privately. Member test password is in your existing backend/examples/biodata-registration.json.

Run the consolidated Batch 7 smoke test:
```bat
node scripts/test-auth-and-review.mjs
```
Provide test Matrimony ID, test member email and password and admin email/password.
No authenticator prompt in password_only mode. Type REVIEW only for a fictional
pending profile you intend to permanently change. Choose APPROVED for first test:
1. Pending correct member credentials → 403 PROFILE_PENDING_REVIEW.
2. Admin login succeeds; pending list/detail/protected photo read succeed.
3. Review succeeds; audit + notification queue inserted transactionally.
4. Re-review gets 409 (already reviewed).
5. Approved member login succeeds, /auth/me works; member admin access gets 403.
6. Refresh rotates credential; old credential replay gets 401 and revokes session.
7. Logout revokes session; old admin/member access JWT gets 401.

Use a SECOND fictional PENDING profile, a different test ID, to repeat with
REJECTED. Rejection requires reason and rejected member remains denied
(403 PROFILE_REJECTED). No profile can be approved twice or rejected then
reapproved in this batch. Do not run against real or production records.

Process simulated email queue using the existing Batch 5 worker:
```bat
node src/workers/emailNotificationWorker.js --once
```
The worker processes eligible notifications; if daily capacity and event policy
allow, status becomes SIMULATED in console mode. Quota, retry or existing backlog
can defer processing; skipped/failed notifications are still visible. "Queued"
does not mean email sent. No paid SMS or real email sent when both modes are
console and environment is development.

Verify in pgAdmin (DBA):
```sql
SELECT approval_status,count(*) FROM namma_devanga_matrimony.member_profiles
GROUP BY approval_status;
SELECT profile_id,admin_user_id,previous_status,new_status,reviewed_at
FROM namma_devanga_matrimony.profile_review_history ORDER BY review_id DESC;
SELECT event_type,status,count(*) FROM namma_devanga_matrimony.email_notification_queue
WHERE event_type IN ('PROFILE_APPROVED','PROFILE_REJECTED')
GROUP BY event_type,status;
SELECT role_at_login,count(*) FILTER (WHERE revoked_at IS NOT NULL) AS revoked,
  count(*) FILTER (WHERE revoked_at IS NULL AND expires_at>clock_timestamp()) AS live
FROM namma_devanga_matrimony.auth_sessions GROUP BY role_at_login;
```

## 8. Manual API validation (Postman alternative)

Base: http://localhost:5000/api/v1. For auth and admin creation JSON POSTs set
X-NDM-Client: web and Content-Type: application/json, use cookie jar. Protected
calls must send Authorization: Bearer <actual accessToken from correct login>;
do not print or share tokens.

| Method/path | Expected |
| --- | --- |
| GET /health/database | 200 |
| POST /auth/admin/login with real local admin email/password | 200 role ADMIN |
| POST /auth/admin/login wrong password | 401 |
| GET /admin/profiles?status=PENDING&page=1&pageSize=20 with admin token | 200 |
| GET /admin/profiles without bearer | 401 |
| GET /admin/profiles/:matrimonyId with admin bearer | 200 |
| GET /admin/profiles/:matrimonyId/photos/:photoId with admin bearer | 200 image |
| PATCH /admin/profiles/:matrimonyId/review with admin bearer and decision | 200 or 409 already reviewed |
| POST /auth/login pending/approved/rejected test member | 403 / 200 / 403 |
| GET /admin/profiles with MEMBER bearer | 403 |
| POST /admin/accounts with MEMBER bearer | 403 |
| POST /admin/accounts without bearer | 401 |
| POST /admin/accounts with admin bearer and email/password/confirmation | 201 |
| POST /auth/refresh with current cookie | 200, rotated cookie |
| POST /auth/logout with session bearer/cookie | 200, old token fails next request |

Additional admin request body: email, password, confirmPassword only.
The first admin /admin/setup route intentionally requires a direct browser
localhost Origin, local host and enabled server-only authorization, so validate
it via the React page rather than weakening its guard for Postman.
For full bodies see backend/docs/auth-admin-api.md.
If you get 429 during tests, wait for the rate-limit interval instead of disabling
the limits. Use separate browser profiles/cookie jars for member and admin; their
existing login APIs share one refresh cookie name.

## 9. Production

Use the .env.batch7.production.example additions and your established
production configuration. Keep ADMIN_BOOTSTRAP_ENABLED=false and no code.
Public bootstrap must remain disabled; initialize the first production admin
through a trusted DBA-only operator procedure, not by exposing the local setup.
Optional private DBA scripts/SQL included for that rare workflow (not required
for normal local UI). Enabling TOTP is safer for privileged production accounts,
but requires enrollment and a TOTP-capable login client; current UI is
password_only. Restrict admin access by trusted network/VPN/reverse-proxy policy,
use HTTPS, real production contact verification, distinct secrets and backups,
monitor auth rates and worker delivery. Do not commit secrets. No payment
gateway charges or paid-provider calls are added by this batch.

Automated tests exercise service logic, crypto, simulated DB operations and
migration structure; not a full SQL execution or deployment security audit.
Live pgAdmin migration, actual React build/browser and database API smoke tests
must be run in your Windows project using these instructions.
