# Namma Devanga Matrimony — Batch 15: corrected frontend integration

This is the complete replacement React frontend and a **merge-only backend patch** for your existing Batches 1–14. Do not replace your entire backend folder with this patch. It does not contain the unchanged backend modules, credentials, database dump, real member information, payment credentials, or production deployment configuration.

## 1. Backup and copy

1. Stop frontend and backend development servers (Ctrl+C). Back up both source folders, all local .env files, and PostgreSQL database `namma_matrimony`. No live data is touched by our isolated tests.
2. Replace the existing `frontend` folder contents with the full `frontend` from this ZIP (or rename your old folder and copy the new one). Restore your existing `frontend/.env` public support configuration; do not copy credentials to the frontend. If absent, create it from `frontend/.env.example`.
3. Merge this ZIP's `backend` folder into the existing `backend`, allowing replacement of the included files only. All Batches 1–13 modules remain in place. Batch 14 contact routes are also included in case you copied only the frontend last time. **Keep your existing backend/.env and package files.** Use the same current backend dependencies.
4. In pgAdmin connect to the **namma_matrimony** database as database administrator. Ensure Batches 1–13 were applied, including 006 and 007 for admin creation. Check Batch 14:

```sql
SELECT to_regclass('namma_devanga_matrimony.contact_enquiries');
```

If this returns NULL, run `backend/database/migrations/devanga/014_contact_enquiries.sql` once. Otherwise skip 014; it is not a repeatable migration.

5. Run the **entire** `backend/database/migrations/devanga/015_restore_biodata_and_otp.sql` as DBA. It is transactional and additive, preserves old profile IDs and photo data, makes sub-caste nullable, expands about_me to 2000, adds private alternate contact, parent Bedagu, citizenship/options and partner preferences. Existing member rows are retained. Do not drop or recreate the database. Then run `backend/database/verification/015_verify_biodata_and_admin.sql` to check the fields, role privileges and admin gate. The last permission query should be true/false/false. No setup code or password is exposed by this verification query.

## 2. Local development configuration

Verify the following values in your actual existing backend/.env. Only update conflicting keys, not the whole file.

```dotenv
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:5173
# For your existing password-only local development admin:
ADMIN_MFA_MODE=password_only
# No real messages/transactions required for a local smoke test:
EMAIL_MODE=console
SMS_MODE=console
PAYMENT_MODE=disabled
```

Keep your existing DB credentials, OTP_HMAC_SECRET, JWT_ACCESS_SECRET, and other configured values. If you intentionally use real email in development, keep your working mail settings; console mode is only the free test option. Do not use console mode for production. Keep localhost consistent: do not mix 127.0.0.1 with localhost, do not change the API port unless both .env files are updated, and do not proxy local first-admin creation.

`frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:5000/api/v1
```

In Windows CMD terminal 1:

```bat
cd /d D:\Matrimony_Websites\Github\namma_devanga_matrimony\backend
npm install
npm run dev
```

In terminal 2:

```bat
cd /d D:\Matrimony_Websites\Github\namma_devanga_matrimony\frontend
npm ci
npm run dev -- --host localhost
```

Open http://localhost:5000/api/v1/health and http://localhost:5000/api/v1/health/database. Both should indicate success before opening http://localhost:5173. If Vite uses a different port, stop the other process or update FRONTEND_URL to that exact origin and restart the backend. An actual backend response is required; there is no dummy login or fallback hardcoded master list.

## 3. Admin creation and login — important fix

A real PostgreSQL test reproduced the login problem: the session INSERT used its role parameter both as a varchar column and an untyped comparison. PostgreSQL raised SQLSTATE 42P08 (inconsistent parameter types). The included `backend/src/modules/auth/auth.repository.js` explicitly types the role in both places. Both admin and member login now use the corrected query.

Existing admin: do **not** create another first administrator or reset a password just for this update. Open a separate private browser window to avoid a current member session and go directly to:

http://localhost:5173/nammaDevanaga-adminDashboard

Use your existing admin email and password. The form now asks for a 6-digit authenticator code only if the server is actually configured for TOTP. Password-only mode is only the local workflow we agreed to; keep strong MFA for production.

First administrator only, if verify SQL shows no admin exists:

1. Run the following as DBA in pgAdmin (setup gate created in Batch 7 migration 007):

```sql
SELECT * FROM namma_devanga_matrimony.issue_first_admin_setup_code();
```

2. Privately copy the one-time setup code from Data Output into actual backend/.env:

```dotenv
ADMIN_MFA_MODE=password_only
ADMIN_BOOTSTRAP_ENABLED=true
ADMIN_BOOTSTRAP_CODE=your_generated_code
```

The code is valid for 24 hours and only first setup. Never put it in Vite, a browser form, or source control. Restart backend. Navigate to http://localhost:5173/create-nammaDevanga-admin from a private browser window. Enter admin email, password (minimum 10 characters), and confirmation. Upon success, use the administrator login URL. Then set ADMIN_BOOTSTRAP_ENABLED=false, clear ADMIN_BOOTSTRAP_CODE, and restart backend. Additional admin creation is possible only through an authenticated admin session; a normal member cannot create an admin.

If creation fails, the UI now shows the actual API error code and setup guidance. Common codes:
- NETWORK / UNTRUSTED_ORIGIN: frontend URL and backend FRONTEND_URL must agree exactly.
- SETUP_DISABLED: enable the backend-only one-time setup as described.
- SETUP_UNAVAILABLE: verify the gate, expiry, whether an admin already exists, and correct DB.
- ADMIN_CREATION_DISABLED: first local setup requires password-only configuration.
- INVALID_CREDENTIALS: sign in using an admin account, not a normal matrimonial member.
- INVALID_LOGIN_INPUT: ensure the server mode matches the form, including authenticator code for TOTP.

Do not remove local bootstrap authorization, rate limiting, CSRF headers, session role checks, or KYC/payment controls to fix a configuration problem. Website public navbar does not expose admin routes.

## 4. Restored biodata UI

Five original maroon/gold/cream steps with existing headings, grouped subsections, radio pills, selected-language chips, gradient progress line, gold completion marks, photo preview, review accordions, declaration, Back/Next actions, and clear form. Existing Home, About, Contact, Member pages, Membership and Admin design remain intact.

- Personal: no personal Bedagu, sub-caste optional, DOB minimum male 21 / female 18; neutral 18 floor for Other (platform decision). Dates use India calendar, adult maximum 120 retained. Family deity label has English translation. About me 50–2,000.
- Mobile and email: valid primary contact, send/verify, resend after 60 seconds, 5-minute expiry, three failed attempts maximum, shared persistent hashed destination counter across resends and new sessions. Lock is one hour; users can also change to a different contact. Other rate limits remain. No Restart Contact Verification button. Expired overall registration session automatically asks for both new codes. Console mode prints OTP only in the backend terminal, never API output.
- Alternate contact: optional text up to database storage limit 150 characters, no format/OTP validation and not available to other members via browse or contact unlock. Email has no alternate field.
- Education: qualification and employment status, **employment sector and annual income mandatory** (database seed includes Not currently employed and income preference options). Occupation required for employed/self-employed as per original backend validation.
- Family: optional father's and mother's Bedagu, sibling counts linked to total, family details preserved.
- Partner: all screenshot preferences, including multiple qualifications and dependent courses, physical status, Nakshatra, Kuja Dosham, citizenship and states/districts. Choices from PostgreSQL. Other-selection detail required where the DB master marks requires_other. Matching integrates new structured filters; old single qualification continues to work for old profiles. Citizenship is also selectable on Education for effective matching.
- Personal photos: 1–3 sequential, genuine JPG/JPEG/PNG max 5 MB each, primary photo, delete, and backend image decoding. PostgreSQL BYTEA is retained; no S3.
- Validation: Next and forward step click both check all earlier mandatory fields, then final submit rechecks all five. Backend repeats validation, exact master ID resolution, proof and age checks. A successful creation displays Matrimony ID and a review notification message while resetting to a blank biodata form below. No duplicate submit while pending.
- Navbar: direct offset-correct section jumps and animation-frame scroll highlighting; refresh on a selected hash scrolls to the intended section.
- Editable option lists: DB masters via /masters, dependent districts and courses via their existing endpoints, citizenship through shared.citizenships. No hardcoded domain-option fallback in the active wizard. Consent, unknown time, and photo-primary star are action controls, not master choices. For user-defined list values, add to the corresponding master table with is_active=true and the desired sort_order. Do not remove a referenced master row; deactivate it thoughtfully. IDs/codes are stable. Archived inactive choices can require reselecting on edit. Admin workflow statuses and membership entitlements are server business rules, not arbitrary labels.

## 5. Test locally after copying

Backend:

```bat
cd /d D:\Matrimony_Websites\Github\namma_devanga_matrimony\backend
node --test tests/*.test.mjs
```

Frontend:

```bat
cd /d D:\Matrimony_Websites\Github\namma_devanga_matrimony\frontend
npm test
npm run lint
npm run build
```

Optional browser checks with Vite running (test uses mocked API, not the live database):

```bat
npx playwright install chromium
set UI_TEST_URL=http://localhost:5173
npm run test:ui
```

Manual smoke checklist: direct admin creation (if no admin exists), actual admin login and review; complete fictional registration via console OTP; test underage male/female, blank optional sub-caste, missing annual income/employment sector and attempt to skip steps; photo submit/approval; login member and test browse/matches/favorites/interests/membership; edit existing profile and review again; confirm free members never see protected phone/email/alternate contact. Payment processing and real SMS/email are intentionally not exercised by this update.

Tests performed while preparing the package: full previous backend test suite plus new checks, isolated PostgreSQL engine migration 001–015 and protected app-role administrator create/login/OTP/profile creation/administrator approval/member login/member edit. Browser smoke suite uses controlled API responses and frontend integration shapes. Your existing database, credentials, live Cashfree configuration and actual delivery providers were not accessible. Complete the local smoke checklist before production. 

## Verification results

- 274 backend automated tests passed, 0 failed.
- 10 frontend API-client tests passed, 0 failed.
- 17 browser smoke checks passed, including section navigation and complete registration against controlled responses; no uncaught page errors.
- Frontend lint and production build passed.
- Independent isolated PostgreSQL-engine test applied the original migrations through 015, created/authenticated an admin via the actual repository and service, verified the three-attempt lock across sessions, registered with optional sub-caste, 2,000-character About Me and multi-select partner options, approved, signed in as member, and submitted an edit. No provider activity or existing member data.
- Removed unused mock-only frontend code and retained the original page import paths as wrappers for the actual API-integrated screens. This avoids accidentally routing to hardcoded demo credentials, lookup lists or candidates.
