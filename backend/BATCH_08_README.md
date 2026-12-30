# Namma Devanga Matrimony — Backend Batch 8

Incremental patch for the **completed Batch 7** (including migrations 005, 006 and 007). Frontend is deliberately untouched.

## Scope
- My Profile: own complete biodata, display labels, primary and other protected photos.
- Edit My Profile: reuse all four biodata data sections, master values and photo validation from Batch 6. Keep, add, remove, reorder and select primary photos in a single atomic update.
- Browse Profiles: paginated approved/active/verified member results, search using 15 conceptual criteria or exact Matrimony ID.
- Saved search: one last set of criteria per signed-in user, restored from PostgreSQL at the next login using GET saved-search. Not a separate saved-search list or tab.
- An approved member who edits biodata or photos is returned to PENDING. Their edited data disappears from browse; all their sessions are revoked, and they can sign in again after administrator approval. The existing Batch 7 review API and approval/rejection notification workflow are reused. No new delivery events.

Matches (based on partner preferences), Favorites, Interests, subscriptions/payment processing, contact-change recovery and frontend integration are not part of this batch. Partner preferences themselves are editable here.

## 1. Merge files without replacing the project

1. Stop the running backend in VS Code terminal (Ctrl+C).
2. Back up or commit the current backend and back up the PostgreSQL database before applying the migration. Keep secrets outside Git. Do development validation first.
3. Extract the ZIP to a temporary folder. It contains a **backend/** folder only.
4. Merge its backend contents into your existing project:
   `D:\Matrimony_Websites\Github\namma_devanga_matrimony\backend`
5. The only existing file expected to overlap is `src/routes/index.js`, based on the complete Batch 7 delivered earlier. If you have customized it, do not overwrite it; add these two lines instead:
   - Alongside other route imports: `import memberRoutes from "../modules/members/member.routes.js";`
   - Before `export default router;`: `router.use("/members", memberRoutes);`
6. Keep every existing Batch 1–7 file, `.env`, `.env.example`, `.env.production.example`, `package.json`, lockfile, nodemon settings, and previous database migrations and seeds. Do not delete or replace the entire backend folder.

No new environment variables and no new npm dependencies. Batch 8 reuses the existing Express, PostgreSQL, Multer and Sharp setup. Existing SMS/email/payment modes remain exactly as configured.

## 2. Apply ONLY migration 008

In pgAdmin, open Query Tool for database **namma_matrimony**, using your existing PostgreSQL DBA / owner-capable role (e.g. postgres, not namma_devanga_app).

First check:

```sql
SELECT current_database(),
       to_regclass('namma_devanga_matrimony.admin_creation_history') AS batch7,
       to_regclass('namma_devanga_matrimony.member_saved_searches') AS batch8;
```

Expected before first installation: namma_matrimony, a non-null Batch 7 table, and NULL for Batch 8. If Batch 8 already exists, do not re-run the migration blindly; inspect the schema and verification results.

Open and execute the whole file:

`database/migrations/devanga/008_member_profiles_and_search.sql`

It runs as one transaction. Adds revision (default 1 for existing profiles), two tables, two indexes and a narrowly scoped profile-edit function. Existing IDs, profiles, OTP records, passwords, photos and review history are preserved during migration. No DROP/TRUNCATE or reseeding.

If any statement fails, stop, capture the first error (redact secrets), execute ROLLBACK if the session is still in a transaction, and resolve it before restarting or attempting the migration again. Do not manually remove earlier tables or broaden application permissions.

## 3. Verify the migration

Open and execute:

`database/verification/008_verify_member_profiles_and_search.sql`

Expected:
- member_profile_edit_history and member_saved_searches are present.
- revision is bigint, NOT NULL, default 1.
- privilege check in column order: true, true, true, false, false, false, false, false, true.
- all existing profiles retain 1–3 photos and one primary photo.
- saved-search count and edit history initially empty on a fresh Batch 8 install.

The new objects are under schema namma_devanga_matrimony inside the existing namma_matrimony database. All Batch 4 master tables remain in their original shared/community schemas.

## 4. Start and validate the backend

From the existing backend terminal:

```bat
npm run db:check
node --test tests/member-profile-search.test.mjs
node --test tests/masters.test.mjs tests/otp.test.mjs tests/delivery.test.mjs tests/biodata.test.mjs tests/auth-admin.test.mjs tests/admin-password-only.test.mjs tests/admin-web-creation.test.mjs tests/member-profile-search.test.mjs
npm run dev
```

Keep your current `.env`. For a local integration test, retain NODE_ENV=development, EMAIL_MODE=console, SMS_MODE=console and PAYMENT_MODE=disabled. Do not change live provider settings or send real SMS while testing.

Expected: 21 additional Batch 8 automated tests pass. The merged reference from Batch 7 passed 82 tests (61 prior + 21 new). These test JavaScript behavior, SQL construction and migration structure, not an actual PostgreSQL instance.

Check server GET http://localhost:5000/api/v1/health and GET http://localhost:5000/api/v1/health/database as before. Also check that the existing master/OTP/member/admin API routes still work.

## 5. Live test without frontend (optional)

Use only fictional members on a development DB. At least one fictional member must have valid development OTP proofs, a stored photo and APPROVED status using the Batch 6 registration / Batch 7 admin review workflow. Two approved members allow testing browse/profile detail and candidate photos. Do not use a genuine member for this test.

Keep the server running in one terminal, and run in another:

```bat
node scripts/test-member-profile-and-search.mjs
```

This optional script uses your already-approved fictional member's @example.test email and password. It does not create an admin account or require database admin credentials. It verifies own profile/photos, anonymous denial, search, persisted criteria, and ID lookup if a second approved profile exists. It restores the earlier saved criteria if they can still be validated. Type EDIT only if you want to submit a test edit: the test account will become PENDING and cannot log in until you reapprove it via the existing Batch 7 admin review flow. Otherwise press Enter to skip that part.

Alternatively, use Postman with the API guide and JSON examples. Use Batch 7 member login, then use the returned accessToken as a Bearer token for member routes. A pending/unauthenticated/admin account cannot use these routes.

## 6. API guide and implementation decisions

Read `docs/member-profile-search-api.md` for:
- Complete API paths, input/output shapes and the 15 search fields.
- Reusing the existing Batch 4 masters including caste.
- How to restore saved criteria from DB, edit all biodata fields, and retain/add/delete/set primary photos.
- Protected photo fetch and how session revocation works.

Important: this is intentionally strict about profile review. A rejected revision cannot be edited or logged in through member APIs under the existing Batch 7 rules. A dedicated re-verification/recovery flow for rejected members or verified contact changes will require a later batch. This patch does not modify the previous administrator review API.

No live PostgreSQL execution, UI test or real delivery/payment-provider test was performed in the packaging environment. Apply the migration and do the local smoke test before treating the new feature as ready. No live deployment is included.
