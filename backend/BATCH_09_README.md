# Namma Devanga Matrimony – Batch 9 (backend only)

This incremental patch is for the completed Batch 8, with migration 008 applied.
It adds Matches, Favorites and Interests. Frontend integration is deferred as
requested, so no React files are included.

## What is included

- Matches calculated from the member's existing partner preferences (not Browse
  saved-search criteria); exact structured filters, age/height ranges and optional
  literal text filters. No invented compatibility score.
- Private, persistent favorites, add/remove with idempotent actions and paging.
- Sent and received interests, pending/accepted/rejected/withdrawn status,
  allowed actions, status filters and paging. Only the intended participant
  can respond. One interest per unordered profile pair; no self-interactions.
- Bulk relationship status for existing Browse cards (favorites and interest
  status in a single call, up to 50 IDs).
- One independently queued email for each genuine new received interest and
  each genuine accepted interest. No emails for favorites, rejection or
  withdrawal. Existing email notification preferences, quotas and providers
  continue to be used.
- No payment or subscription enforcement yet; this will be a later batch.

## 1. Copy only this patch

1. Stop the running API (Ctrl+C) and any separately running email notification
   worker. Back up current backend and local database first.
2. Extract the ZIP and merge its `backend/` into
   `D:\Matrimony_Websites\Github\namma_devanga_matrimony\backend`.
   Do not delete the existing folder.
3. Exactly three existing files overlap the Batch 8 reference:
   - `src/modules/members/member.routes.js`: imports and mounts socialRoutes
     immediately AFTER existing requireAuth/requireMember.
   - `src/modules/members/member.repository.js`: appends a single frozen
     memberBrowseSql export, reusing previous candidate SQL/eligibility.
   - `src/workers/emailNotificationWorker.js`: removes the old date-specific
     interest suppression, while preserving delivery quota, event allowlist,
     the same provider and queue state management. Do not run the old worker
     after the migration.
   If any file was customized on your machine, compare and merge just these
   changes instead of overwriting it wholesale.
4. Keep `.env`, templates, package files, nodemon, old migrations and all other
   previous files (including routes/index.js). No new environment variables
   or dependencies.

## 2. Apply migration 009 only

In pgAdmin, connect to the existing **namma_matrimony** database as your DBA
(e.g. postgres, not the restricted application role). Run the following first:

```sql
SELECT current_database() AS database_name,
 to_regclass('namma_devanga_matrimony.member_saved_searches') IS NOT NULL AS batch8,
 to_regclass('namma_devanga_matrimony.member_favorites') IS NOT NULL AS batch9_favorites,
 to_regclass('namma_devanga_matrimony.member_interests') IS NOT NULL AS batch9_interests;
```

Expected for first installation: namma_matrimony, true, false, false. If the
Batch 9 objects already exist, stop and inspect before running SQL again.

Execute the entire file:
`database/migrations/devanga/009_member_matches_favorites_interests.sql`.

This transactional migration creates two tables, indexes and narrowly scoped
owner functions. There is one intentional additive policy update to Batch 5:
remove its one-received-interest-email-per-recipient-per-day partial unique
index, preserving the existing unique event constraint, existing queue rows
and delivery quotas. No old tables are dropped or reseeded; users, credentials,
photos, and approvals are unchanged. If the migration fails, run ROLLBACK if
necessary, capture the first error, and stop rather than retrying older files
or deleting objects.

## 3. Verify

Execute `database/verification/009_verify_member_matches_favorites_interests.sql`.

- First result: correct database and three true presence checks.
- Second result: all true (guarded calls work; private helpers and direct
  social mutation permissions denied; Batch 7 and Batch 8 write APIs retained).
- Third result: all true (daily suppression removed, per-event uniqueness
  retained and unordered-pair uniqueness installed).
- Counts initially empty on first installation; the pre-existing notification
  queue may already contain records.

## 4. Validate and start

From the backend folder:

```bat
npm run db:check
node --test tests/member-social.test.mjs
npm run dev
```

Expected new tests: 26 pass, 0 fail. For the full regression suite (run before
starting or in another terminal):

```bat
node --test tests/masters.test.mjs tests/otp.test.mjs tests/delivery.test.mjs tests/biodata.test.mjs tests/auth-admin.test.mjs tests/admin-password-only.test.mjs tests/admin-web-creation.test.mjs tests/member-profile-search.test.mjs tests/member-social.test.mjs
```

No UI or real provider testing is required at this stage. The reference
merged backend passed all 108 automated tests (82 earlier + 26 new), including
mock-DB service tests, SQL construction and static migration checks. This is
not a live execution of migration 009; verify it in your local PostgreSQL.

## 5. Email notification worker (optional now)

Keep your existing environment. For development use NODE_ENV=development,
EMAIL_MODE=console, SMS_MODE=console, PAYMENT_MODE=disabled. Never run test
dispatch against a production database or real provider.

The API only queues email events in PostgreSQL in the same transaction as
the interest write. It does not send SMTP within an HTTP request.

In a second terminal, if you want to process the development queue:
```bat
node src/workers/emailNotificationWorker.js
```
Or run only one poll:
```bat
node src/workers/emailNotificationWorker.js --once
```

The existing worker uses EMAIL_NOTIFICATION_EVENTS and EMAIL_WORKER_POLL_MS.
Retain INTEREST_RECEIVED and INTEREST_ACCEPTED in the enabled events string.
Development console mode prints the notification subject and marks the row
SIMULATED. In production the existing SMTP provider and rolling 24h quota
limits remain. Each event remains separate even if quota defers delivery or
the next day starts. A successful API response means queue insertion, not
guaranteed mail delivery. SMTP failures/disabled events retain existing
worker behavior; no automatic retry of ambiguous external sends. No SMS
is sent by this batch. Free-tier availability depends on the configured
provider/plan and actual usage; no promise of unlimited free mail.

## 6. API/UI integration later

See `docs/member-social-api.md` and the JSON examples for all endpoints,
response shapes and UI behavior. Live tests need at least two different
approved fictional member accounts. Since you previously chose to defer
authenticated testing until UI integration, no terminal credential prompts
or test users are added. Validate using the actual UI or Postman later in the
isolated development environment.

Design choices: all selected match constraints must pass; male/groom and
female/bride default to the opposite stored gender code; Other has no default
gender constraint. Partner expectations narrative is not automatically scored.
Interests are terminal after acceptance, rejection or withdrawal (no resend
in either direction), to avoid repeated unwanted contact. A hidden candidate
is redacted in existing favorites/interests; removing a favorite or closing
a pending interest remains possible. Acceptance requires both profiles
eligible. No private contact exchange or chat feature is implemented.
