# Namma Devanga Matrimony — Batch 6: Create Biodata / Registration

This update adds real profile registration using the verified Batch 5 registration
session. It does not change your React UI, login, OTP service, existing master APIs,
email/SMS provider configuration, payment configuration or previous migrations.

## 1. Copy files safely

1. Stop the backend with Ctrl+C, then take a backup or commit your current source
   (do not commit .env or secrets).
2. Extract the ZIP. Merge the **contents** of its backend folder into:
   D:\Matrimony_Websites\Github\namma_devanga_matrimony\backend
   Do not delete your existing files/folders.
3. Only src/routes/index.js is intended to overlap the revised Batch 5 package.
   It preserves the known health, database health, masters and OTP routes.
   If you changed that file after Batch 5, MERGE just these two lines rather than
   replacing your route file:
       import biodataRoutes from "../modules/biodata/biodata.routes.js";
       router.use("/biodata", biodataRoutes);
   Put the import with existing imports and the router.use before export default router.
4. No .env, .env.example, .env.production.example, package.json or package-lock.json
   is included. Keep your existing Nodemon and package scripts.
5. From the existing backend terminal:
       npm install multer@^2.5.0 sharp
   Use a maintained, patched version of both packages and commit the package lock.
   Multer parses multipart uploads; Sharp verifies/re-encodes photo pixels.
   Sharp uses platform-specific native libraries; run install on the target OS.
6. In production use the same application code, with your existing Batch 5
   NODE_ENV=production and real delivery configuration. No extra environment
   variables or external storage service are needed for Batch 6.

## 2. Apply the database migration

In pgAdmin, open Query Tool connected to **namma_matrimony** as the PostgreSQL
administrator (not the application role). Back up the development database first.

    SELECT to_regclass('namma_devanga_matrimony.users') AS users,
           to_regclass('namma_devanga_matrimony.registration_sessions') AS sessions,
           to_regclass('namma_devanga_matrimony.member_profiles') AS profiles;

users and sessions must exist; profiles should be NULL before Batch 6.
If profiles already exists, inspect the schema; do not rerun the migration blindly.

Execute this file once in the connected Query Tool:
    database/migrations/devanga/004_create_member_biodata.sql

The migration is transactional and only creates new objects in the existing
community schema. It does not delete or reset any existing masters or OTP data.
Execute:
    database/verification/004_verify_member_biodata.sql

Expected: six new tables, privileges true,true,false,false,false and no profile
rows before registration. After registration the summary shows photo count 1–3
and primary count exactly 1.

## 3. Start and test (no real provider charges)

Keep your current .env, particularly DB settings and OTP_HMAC_SECRET. In development:

    NODE_ENV=development
    EMAIL_MODE=console
    SMS_MODE=console

Restart server:

    npm run dev

The command below runs automated tests with mocked database calls and real Sharp
encoding; it requires no database connection, no email and no SMS:

    node --test tests/biodata.test.mjs

For a complete local PostgreSQL/API smoke test, open another backend terminal.
Use a non-sensitive JPG/JPEG/PNG image (1 to 3 paths, 5 MiB each maximum):

    node scripts/test-biodata-registration.mjs "D:\Photos\test.jpg"

Choose a fictional, unused email ending in @example.test and unused test
10-digit mobile number. Confirm that the running backend uses console delivery.
Copy both OTPs from your server terminal when prompted; no OTP is returned
from the API. Choose the primary image number. The script submits the form
as multipart, and verifies the same token cannot be replayed. The sample
password is for the local test only.

Expected:
    Registration completed: {
      matrimonyId: 'NDM00000001',
      approvalStatus: 'PENDING',
      submittedAt: '...'
    }
    Replay check passed. The registration session cannot be reused.

The actual identifier depends on the PostgreSQL sequence. The sample test creates
a persistent fictional user/profile in your isolated development database.
Repeat using different test contacts. Do NOT run this smoke test in production.
The script checks local .env but cannot inspect a different running process, so
restart the actual local server with console delivery before running.

Run the verification SQL again. Check the PENDING row and primary/photo counts.
If a migration fails, capture the SQL error (not any real credentials or data)
and fix it before starting another batch.

## 4. API contract

See docs/biodata-api.md and examples/biodata-registration.json.
Endpoint: POST /api/v1/biodata/register
Requires the registration token from POST /api/v1/otp/session plus successful
verification of both current email and mobile using the existing Batch 5 API.
For production, only actual SMS and SMTP verification proofs are accepted.

The API uses multipart/form-data with one text field named biodata (JSON string)
and 1–3 repeated file fields named photos. It accepts only JPG/JPEG/PNG, validates
actual image bytes, re-encodes to the same format, rotates to the correct
orientation, strips embedded metadata and constrains image dimensions to 2400 px.
The original file is limited to 5 MiB and the processed file must also fit 5 MiB.
Photos are stored directly in PostgreSQL as BYTEA (binary), not filesystem paths
and not Base64 strings. Base64 adds roughly one third of storage overhead; binary
satisfies the same database-storage requirement and future authenticated API reads
can stream images or encode if needed.

Passwords require at least 8 characters (previous frontend minimum 6 must be
updated when connecting the frontend). Registration reuses the Batch 5 scrypt
password hash helper. Confirmation and OTP values are not stored as profile fields.
Profile creation uses one transaction: lock/contact proof, resolve master options,
insert account, insert profile and child rows, insert language/photo rows, consume
the proof, commit. Any failure rolls the whole transaction back.
The registration endpoint does not accept client-supplied profile status or role.

## 5. Admin review and login (next batch)

New profiles always have approval_status=PENDING, a unique NDM ID, submission
timestamp and consent version. Review fields exist but are initially NULL.
The runtime app role cannot insert/modify approval_status or reviewer fields.
The Batch 5 users.account_status is ACTIVE as before; this is separate from profile
approval. **Do not use account_status alone to permit login.** Batch 7 must check
role=MEMBER, ACTIVE account, APPROVED profile and production evidence of real
contact verification before issuing login credentials/tokens. There is no
login or admin-approval endpoint in Batch 6, no profile search/list/read API,
and no actual review notification is sent yet. Approval/rejection notifications
will use the existing Batch 5 notification queue when the authorized review
workflow is implemented. No public photo endpoint exists in this batch.

All selectable fields in the documented contract resolve from existing database
masters. Text fields stay text; match preferences or extra UI dropdowns that
were not in the earlier source snapshots need explicit mapping when the latest
React source is connected. Do not expose raw database rows or password hashes.

Before deployment: monitor database growth, take encrypted backups, use HTTPS,
a trusted reverse proxy with an approximately 16 MiB whole-request size cap and
upload timeouts, process memory/CPU limits and rate limiting. Do not enable trust
proxy until the actual trusted proxy configuration is known. Per-process
concurrency and persistent fixed-window registration limits supplement those
infrastructure controls. No claims that this alone is a production security audit.
