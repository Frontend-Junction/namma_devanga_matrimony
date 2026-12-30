# Namma Devanga Matrimony — Batch 12 (backend only)

**Scope:** admin operations, subscription lifecycle, expiry notifications, configurable membership plans, membership closure, and member account moderation. Cashfree activation is deliberately deferred. This is an additive patch over the **final Batch 11 Complete** files, not a replacement backend repository.

Use this revised package directly after Batch 11; do not install the previously supplied Batch 12 ZIP. No cleanup SQL is needed if the previous migration was never executed. No new dependency, .env replacement, frontend change, paid SMS, charge, refund, payment activation, or price reseed. Keep the existing 4 published cards and the unlimited profile visits/interests rule. Development and production use the same code with environment-specific settings; separate production DB instance and credentials remain required.

## 1. Install safely

1. Back up PostgreSQL and take a Git checkpoint of your current backend (ensure .env and secrets are excluded). Stop the API and all workers before migration.
2. Extract the zip and merge its backend/ contents into your existing D:\Matrimony_Websites\Github\namma_devanga_matrimony\backend. Windows may prompt to replace two existing files only:
   - src/routes/index.js
   - src/workers/emailNotificationWorker.js

   These contain the final Batch 11 versions plus narrowly scoped additions. If you modified those files locally, compare your Git diff and merge the new imports/mounts and stale-notice check rather than overwriting local logic. Do not delete any existing folders. No package.json or prior migration is included.
3. In pgAdmin connect as postgres (or authorized DBA) to **namma_matrimony**. Open and execute the entire file database/migrations/devanga/012_admin_operations_and_membership_lifecycle.sql. It is a single transaction, requires Batch 11, stops if already installed, and uses the existing schema owner. It adds new objects and a catalog version column; it never drops tables, changes advertised amounts, inserts paid terms or updates payment orders. A one-time backfill schedules jobs for existing finite terms; maintenance window is recommended on large databases because new indexes/ALTER TABLE take locks.
4. Run read-only database/verification/012_verify_admin_operations.sql. All four new-object checks and both no-manager-table checks should be true, all unsafe privilege checks false and lifecycle/status guarded function checks true. The default plan prices should remain 899 / 1499 / 1999 / 2999 INR unless you intentionally changed the catalog before this migration. A dashboard snapshot is initially empty until the worker runs.
5. Merge the new keys from .env.batch12.example into your real .env. Production template is .env.batch12.production.example. Do NOT replace real secrets or copy an entire example file over your .env.

```env
# Preserve the Batch 11 settings while Cashfree onboarding is pending:
PAYMENT_MODE=disabled
PAYMENT_LIVE_ENABLED=false
PAYMENT_LIVE_PUBLIC=false
PAYMENT_REFUNDS_ENABLED=false

# Batch 12 only:
LIFECYCLE_WORKER_ENABLED=true
LIFECYCLE_WORKER_POLL_MS=15000
LIFECYCLE_JOB_BATCH_SIZE=100
LIFECYCLE_MAX_BATCHES_PER_POLL=4
OPERATIONS_DASHBOARD_REFRESH_MS=900000
LIFECYCLE_DB_TIMEOUT_MS=30000
```

Retain the existing EMAIL_NOTIFICATION_EVENTS string (including PLAN_EXPIRING_7D, PLAN_EXPIRING_1D, PLAN_EXPIRED), existing daily quotas, EMAIL_MODE=console and SMS_MODE=console in development. Production must use approved real providers or disabled modes and isolated credentials. No new secrets or roles are required. The lifecycle worker uses the existing restricted application DB role with only time-bound guarded lifecycle functions, not the payment worker role. It cannot fulfil or refund a payment.

## 2. Validate

From your existing backend CMD:

```bat
npm run db:check
node --test tests/operations.test.mjs
node --test tests/*.test.mjs
```

Reference results: 40 new tests plus 181 tests from the supplied B1–11 reference (221 total). Your previous local count was 189, so expect 229 if every prior local test is retained. A different count is acceptable only if explained by actual test files; require zero failures. Tests cover pure/service behavior, parameterized query inspection and SQL structure, not an executed PostgreSQL migration or a real gateway transaction.

Run one bounded processing pass:

```bat
node src/workers/membershipLifecycleWorker.js --once
```

Expected on a fresh DB without eligible terms:
```text
Membership lifecycle worker started. No payments or SMTP calls.
Lifecycle jobs: {"processed":0,"queued":0,"expired":0,"skipped":0}
Dashboard snapshot refreshed.
```

If existing terms have due jobs, nonzero counters are normal. Do not run fixture-generating SQL on production. Re-run verification SQL: a dashboard snapshot row with payment_environment test and a recent calculated_at should now exist.

In separate terminals (development):

```bat
npm run dev
```
```bat
node src/workers/membershipLifecycleWorker.js
```
```bat
node src/workers/emailNotificationWorker.js
```

The email worker is optional now. Do not start the payment worker while PAYMENT_MODE=disabled. When actual live orders exist in the future, pause new orders with PAYMENT_PAUSE_NEW=true rather than disabling reconciliation. Keep long-running workers supervised and restart on failures; default lifecycle worker polls every 15s, bounded to four batches of 100 and aggregate refresh every 15 minutes. --once means one poll, not all backlog. It exits nonzero if processing or dashboard refresh fails. Worker stops gracefully on SIGINT/SIGTERM. Error logs do not include raw SQL parameters or contacts.

Optional live DB smoke test: in an isolated development DB with console-only delivery, stop all workers and run database/examples/012_lifecycle_rollback_smoke.sql after you have an approved fictional @example.test member with no order/subscription. It refuses real accounts and existing due jobs. It creates one synthetic term in an explicit transaction, tests trigger, expiry, stale suppression and deduplication, rolls back. Never run on production; do not add fake paid terms permanently. The sequence can advance even though data rolls back. If no fictional approved member exists, skip this optional test until UI integration.

## 3. What is new

| Area | Behavior |
|---|---|
| Admin overview | Background-calculated aggregate counts for profile review, subscriptions, closures and payment status. Snapshot is one small row, not a full database count per page load. |
| Plan configuration | Four existing paid cards editable in DB or via admin API. Plan version increments on each update; concurrent edits conflict. Only future reserved purchases use updated catalog terms. Existing order/subscription snapshots and credits never change. |
| Member moderation | Only ADMIN can suspend/restore MEMBER accounts, with expected status and reason, audited. Existing sessions revoked; fresh login required after restoration. Hidden from existing approved-member browse/search/contact flows while suspended. No role elevation, profile approval override, deletion, paid-term extension or refund. A captured payment requiring eligibility review stays handled by Batch 11 operators. |
| Plan descriptions | The existing Batch 10 relationshipManager flag controls descriptive plan copy only. No separate staff directory, assignments, manager routes, manager workflow, or new related database tables. |
| Until-married closure | Member submits voluntary closure with explicit confirmation; admin approves or rejects with a member-visible note. Approval cancels that term and contact entitlement, without changing the past payment or account visibility. No automatic refund or waiver of refund rights. |
| Expiry jobs | 7-day / 24-hour reminders and expiry, without changing unlimited profile browsing/interests. At the actual end time Batch 10 already disallows paid contact unlocks even before the worker marks EXPIRED. |
| Admin finance | Read-only environment-scoped order/transaction/refund/settlement views. No secret, raw webhook or payment session data. |

## 4. Scheduling and email

The Batch 12 trigger runs in the existing verified subscription activation transaction and creates three durable jobs for finite active terms. The worker finds due jobs using a partial index, processes them in short bounded transactions, marks a term EXPIRED when due, queues an existing Batch 5 email event using its unique subscription key, then completes the job atomically. A DB transaction advisory lock avoids overlapping processing even across duplicate worker starts. No SMTP or Cashfree call is made in this worker. The old email notification worker still owns daily quota, provider delivery, and payment receipt details. Previously queued Batch 5/9/11 events are preserved.

7-day reminders are eligible only from 168 to 144 hours before expiration, and 1-day notices only within the final 24 hours. Missed windows are skipped, not sent as misleading reminders. Expiry messages are eligible for up to 7 days after expiry and are suppressed for a replacement term, suspended/disapproved account or changed email address. Until-married terms have no expiry jobs. Stale queued plan notices are checked again immediately before send; a tiny race with account changes after this check cannot be eliminated across an external SMTP provider. Quota can delay or prevent any message: 60 important notifications/day in the current default is not enough to guarantee delivery of mass simultaneous reminders. No claim of unlimited free email. Expiry/entitlement correctness does not depend on email delivery.

The existing worker's ambiguous SMTP failures remain failed for manual review, not automatically resent. Monitor stuck SENDING/FAILED and stale dashboard snapshots; no automatic retry of an ambiguous external send. This design uses the durable Postgres event queue (no new Redis/Kafka or monthly service fees).

## 5. Plan configuration

Run the optional read-only/commented example in database/examples/012_configure_plan.sql when ready. The existing relationship_manager flag in membership_plans and its purchased snapshot remain in place for plan descriptions and compatibility with Batches 10–11. They are not a new relationship-manager operational feature. If the benefit is advertised, provide it through your own manual business process, or omit the description if it is not offered.

Catalog may be directly configured by DBA as requested; direct DBA edits bump catalog version and timestamp, but admin API adds actor audit data. Use authorized DB access and DB change logs for direct edits. Prefer API for online configuration. Admin API sends decimal INR text (e.g. "2999.00"), and backend converts to integer paise (299900). Do not change currency or use floats for money. Public Batch 10 endpoint still returns priceInr: 2999 and pricePaise: 299900. No discount/other site comparison. Checkout must show actual server-reserved price and obtain customer confirmation before paying if the price has changed.

## 6. API/UI integration later

Read docs/admin-operations-api.md. Admin UI will reuse the existing authenticated admin login. Existing Batch 7 review endpoints remain. Members use their own session; no manual user_id parameter is accepted. Photo storage in PostgreSQL remains unchanged. The new member lifecycle endpoint is separate from existing membership summary/history; frontend can load it only when needed. No frontend files are included.

## 7. Scale, limitations and next steps

- Separate community repos/schema/instances and separate secrets as planned. Keep actual customer, test and production data isolated.
- Keyset paging max 100 rows; admin lists never fetch image bytes; payment histories are not joined to raw callbacks. Uses parameterized queries, authenticated roles, mutation origin checks, DB-backed per-actor rate limits, 5s admin query limit, immutable purchase snapshots and guarded state transitions. Admin reads rely on the existing current-session middleware; in-flight read may complete after revocation. Mutations recheck session in DB under lock.
- Dashboard counts are **as of calculatedAt**, not real-time, and profile approval totals include suspended accounts (suspended count separate). Only payment order counts are separated by provider environment; community DB data itself must be isolated by environment. Snapshot refresh can scan large tables, deliberately in a background worker with timeout; tune cadence using EXPLAIN ANALYZE and load tests. If refresh fails, old data remains; show its timestamp, not a false live status. No guaranteed latency/concurrency target; actual 5-lakh-plus dataset/load, DB WAL/backups and connection pressure require real measurement.
- SQL migration and optional live DB smoke test need verification on your local PostgreSQL; automated reference tests do not prove live DB behavior. Run before release. Existing B1–11 app and real Cashfree activation remain deferred as agreed. No payment success, bank settlement or refund is simulated as real. Finance UI can view status but must use existing DBA/provider reconciliation/refund procedures. A closure is not a refund. Refund rights and sensitive staff data must be handled operationally; no auto-matchmaking, relationship-manager assignment, self-service profile deletion, account reinstatement from DISABLED, mass email delivery, or automated dispute resolution is added.
- Before production, independently review permissions, backup/restore, OTP and JWT secret rotation, privacy/compliance, provider-approved webhooks, security and performance/load tests. Continue with staging payment tests after Cashfree KYC and domain approval.
