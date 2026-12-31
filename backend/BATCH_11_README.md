# Namma Devanga Matrimony — Batch 11 (Cashfree)

Backend-only additive patch for the **final Batch 10**. Copy the contents of this archive's `backend` into the existing repository's `backend` directory, keeping the earlier files and your actual `.env`. Back up source and database first. Only these existing files intentionally change:
- `src/app.js`: mount signed webhook before JSON parser.
- `src/routes/index.js`: register authenticated payment routes.
- `src/modules/membership/membership.routes.js`: replace the previous hard-coded purchaseAvailable=false with actual configured checkout status.
- `src/workers/emailNotificationWorker.js`: append committed order/transaction reference and paid amount to payment receipt emails.

No new npm dependencies. No changes to biodata fields, profile search, favorites, interests, prices, contact credits, auth, database name/schema, existing photos, or frontend files. Earlier application and email workers still work with the new migration even when payment mode is disabled.

## 1. Cashfree merchant onboarding (official sources)

1. Open https://merchant.cashfree.com/merchants/signup or the official dashboard at https://merchant.cashfree.com/merchants/login. Register with your business contact details; secure the operator login and enable MFA.
2. Select Payment Gateway, NOT Payouts/verification products. Choose the legal entity type that accurately describes your business. Enter Namma Matrimony or your actual registered legal business name; describe Namma Devanga Matrimony and its paid membership service. Do not claim a legal registration you do not have.
3. Complete Cashfree's onboarding and KYC/KYB. The exact document list depends on entity, category and risk assessment: PAN, authorized signatory identity, business registration/proof if applicable, verified bank account/IFSC and bank proof, GST registration if legally applicable, and site information. Cashfree reviews the business, settlement account and live website. It may request additional documents or charge an applicable KYC fee; confirm terms before accepting.
4. Provide a functioning HTTPS website with transparent plans, contact/support information, privacy policy, terms, cancellation/refund policy and delivery/activation terms. Obtain approval for matrimonial services. The business/MID and settlement account must be verified by Cashfree. Do not make fake KYC submissions or create duplicate merchant accounts to reuse offers.
5. Cashfree assigns your Merchant ID (MID) in the merchant dashboard. It is not a locally generated ID. The MID is for merchant identification/support. The **App ID (Client ID) and Secret Key** under Payment Gateway > Developers > API Keys are the API credentials. In the dashboard use the Test/Sandbox mode for development and actual Live keys only after KYC/activation. Menu wording may vary. Do not send passwords, API keys, bank details or identity documents to chat, commit them, or place them in React.
6. In Developers > Whitelisting, add the actual frontend domains permitted for checkout; ask Cashfree to confirm sandbox localhost or approved sandbox hostname support. Live/staging domains must be approved HTTPS sites. Enable only UPI and domestic credit/debit cards in merchant payment methods; disable wallets, EMI, net banking, Pay Later, bank transfers, international modes and optional surcharges. The server sends `order_meta.payment_methods=upi,cc,dc`; verify the actual hosted checkout matches. UPI Intent on mobile; order-specific QR on supported checkout. Manual UPI ID entry only if authorized by Cashfree/NPCI. Do not use a personal static QR code to claim payment verified.
7. Under Developers > Webhooks, register HTTPS URL for each account code:
   `https://YOUR_API_HOST/api/v1/payments/webhooks/cashfree/ACCOUNT_A_TEST` (sandbox)
   `https://YOUR_API_HOST/api/v1/payments/webhooks/cashfree/ACCOUNT_A_LIVE` (live)
   Subscribe to payment success/failure/user-dropped and refund events where supported. Use the matching account/keys and API version 2025-01-01. Provider delivers signed webhooks, never trust the browser redirect. For local sandbox, an optional HTTPS tunnel to the backend can deliver webhooks; never expose a development app with terminal OTPs/admin endpoints to the unrestricted internet. Restrict tunnel to webhook path only; reconciliation works without a tunnel.
8. Confirm merchant pricing **in writing**: published 0% offer for qualifying new merchants first cumulative INR 20 lakh or March 31, 2027, whichever comes first; one merchant per PAN/bank account, payment mix and other exclusions, GST still applies. Standard advertised platform fee 1.95% before applicable taxes and payment-method deductions. No extra GST/gateway fee is added to advertised user prices. Merchant remains responsible for legally required tax accounting and invoices; fees/tax from settlements are recorded, not estimated or added to checkout.

Official pages (consult for current behavior):
- https://www.cashfree.com/docs/help/account/overview
- https://www.cashfree.com/docs/api-reference/api-best-practices
- https://www.cashfree.com/docs/payments/online/web/redirect
- https://www.cashfree.com/docs/api-reference/payments/latest/orders/create-order
- https://www.cashfree.com/docs/api-reference/payments/latest/payments/get-payment-by-id
- https://www.cashfree.com/docs/api-reference/payments/latest/refunds/create-refund
- https://www.cashfree.com/docs/api-reference/payments/latest/settlements/get-settlements-by-order-id
- https://www.cashfree.com/payment-gateway-charges/
- https://www.cashfree.com/upi-qr-code/
- https://www.cashfree.com/fee-tnc/

## 2. Migration and restricted worker login

Use pgAdmin Query Tool connected to database `namma_matrimony` as postgres or another DBA with permission to create a role, grant DB connect, and SET ROLE namma_devanga_owner. Do not run as namma_devanga_app.

1. Run `database/migrations/devanga/011_cashfree_payments.sql` in full, **once**, after final 010. It uses one transaction and does not delete or recreate old tables. If any error occurs, rollback and correct the error; do not blindly rerun part of it.
2. Run `database/verification/011_verify_payments.sql`. Tables should exist. Check the ordinary app cannot mark paid, invoke fulfillment, insert subscriptions, switch accounts or request refunds; only separately restricted worker can execute verified fulfillment / complete a refund. Existing account records remain unchanged.
3. In pgAdmin, expand Login/Group Roles, find `namma_devanga_payment_worker` (created NOLOGIN by migration). Open Properties > Definition, set a distinct long randomly generated password; Privileges > Can login? Yes. Keep Superuser, Create roles, Create databases, Replication, Bypass RLS all No. Save. Do not grant memberships in admin/owner roles. Alternative in psql as DBA: `ALTER ROLE namma_devanga_payment_worker LOGIN;` then `\password namma_devanga_payment_worker` to prompt for password (not SQL or terminal history). Use a password distinct from DB_PASSWORD. For production supply worker-only secret configuration with protected service identity; do not install the worker password on public HTTP process unnecessarily.
4. Configure a real Cashfree sandbox account in `database/examples/011_configure_cashfree_accounts.sql` (uncomment only test account A block). account_code is your internal unique alias, MID is optional nonsecret reference. No keys or bank numbers in DB. The existing Batch 5 primary switch is reused, and trigger audits updates.

Example as DBA:
```sql
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
INSERT INTO namma_devanga_matrimony.payment_gateway_accounts
 (account_code, display_name, provider_code, environment, is_enabled, is_primary)
VALUES ('ACCOUNT_A_TEST','Cashfree sandbox A','CASHFREE','test',true,false)
ON CONFLICT(account_code) DO NOTHING;
SELECT namma_devanga_matrimony.set_primary_payment_account('test','ACCOUNT_A_TEST');
COMMIT;
```

If you previously used the same account_code with a placeholder provider, inspect it first. Use a new code or fix the unused placeholder only after confirming it has no historical orders. Never repurpose a code with transactions.

## 3. Development configuration

Copy only new settings from `.env.batch11.example` into existing `backend/.env`. Edit existing PAYMENT_MODE instead of adding a duplicate. Keep all previous auth, DB, OTP and email settings. Example (placeholder values, not real credentials):
```env
NODE_ENV=development
PAYMENT_MODE=test
PAYMENT_LIVE_ENABLED=false
PAYMENT_LIVE_PUBLIC=false
PAYMENT_LIVE_PILOT_USER_ID=
PAYMENT_PAUSE_NEW=false
PAYMENT_REFUNDS_ENABLED=false
PAYMENT_PUBLIC_API_ORIGIN=
PAYMENT_ORDER_EXPIRY_MINUTES=30
PAYMENT_WORKER_POLL_MS=2000
PAYMENT_HTTP_TIMEOUT_MS=12000
PAYMENT_VERIFY_INTERVAL_SECONDS=30
PAYMENT_MAX_LIVE_PAISE=1000000
PAYMENT_WORKER_DB_USER=namma_devanga_payment_worker
PAYMENT_WORKER_DB_PASSWORD="YOUR_NEW_WORKER_PASSWORD"
PAYMENT_ACCOUNT_ACCOUNT_A_TEST='{"environment":"test","clientId":"PASTE_SANDBOX_APP_ID","clientSecret":"PASTE_SANDBOX_SECRET"}'
```
JSON environment is in single quotes; values are strings. Use exactly matching uppercase account code and actual keys. Store secrets privately; real .env stays Gitignored. If a secret has been shared, rotate it. Worker-only DB secret can be injected as environment into just the worker process in production.

## 4. Validate

From Windows Command Prompt in backend:
```bat
node --test tests/payments.test.mjs
node --test tests/*.test.mjs
npm run db:check
npm run dev
```
A second terminal (same backend):
```bat
node src/workers/paymentWorker.js
```
A third terminal (optional, existing email queue):
```bat
node src/workers/emailNotificationWorker.js
```
Keep all running. The server remains on localhost:5000. No new npm packages or package.json replacement needed.

First create and admin-approve a fictional adult member via existing Batch 6/7 registration/login (example.test email, fictional test contact details, not a real person). Use console OTP in development. Stop React/Vite temporarily to free the FRONTEND_URL port; the sandbox-only helper serves a temporary checkout at http://localhost:5173:
```bat
node scripts/test-payment-sandbox.mjs
```
Enter approved fictional email and password (hidden), choose a plan, type SANDBOX, wait for order status PENDING and open checkout in the browser. Cashfree sandbox host/domain approval may be needed; if localhost is unavailable, use an approved HTTPS test frontend and existing API contract, or ask Cashfree support. Use only current test UPI/card details from official Cashfree test data / merchant dashboard. Never use your real UPI PIN or cards in sandbox. Verify successful payment, failed attempt, user-dropped attempt, closing browser before return, duplicate webhook, wrong signature. For separate tests use fresh fictional approved members; do not clear actual payment orders/transactions/subscriptions to retry. Reopen existing order in helper by entering its order ID. Helper stops after 12 minutes; restart with existing order ID if required. A paid member cannot buy another plan until expiry/cancellation; renewal/upgrade scheduling is deliberately deferred rather than lose credits.

After success run 011 verification SQL again: payment_orders PAID, payment_transactions SUCCESS, subscription_id present, member_subscriptions activated once, email queue one PAYMENT_SUCCESS. Check Batch 10 membership usage / plan. Sandbox does not settle bank funds. In development, optionally enable full refund dispatch only after reviewing and executing the owner-only refund example, then verify refund status and cancelled subscription. Test payment/refund are simulated.

## 5. Private LIVE pilot (money actually credited)

Sandbox cannot deposit money. Use staging with production security settings and real live provider keys only after Cashfree activation and a provider-approved payment pilot. **Do not set PAYMENT_MODE=live in the normal development .env.** Use separate PostgreSQL instance and isolated production-profile secrets, not shared development data. Keep the same DB/schema names on the separate instance; apply 1–11 there. Configure actual HTTPS frontend and backend origins. Do not mark console-verified accounts as SMTP/SMS manually; live pilot member needs genuine verified contact details and admin approval (real production email/SMS modes). Provider may require a different authorized payer, minimum transaction amount or limitations on self-testing; obey it, and do not make repeated circular payments.

1. Configure verified merchant ACCOUNT_A_LIVE in isolated DB and matching live App ID/Secret, webhook, verified settlement account.
2. Apply `database/examples/011_private_live_pilot.sql` ONLY in private staging if Cashfree allows a small INR 10 transaction. It creates a separate plan without altering four production plans. If provider minimum/terms disallow this amount, obtain approved pilot instructions; the helper refuses amounts above INR 10.
3. Set `NODE_ENV=production`, existing real contact verification modes, HTTPS FRONTEND_URL, HTTPS PAYMENT_PUBLIC_API_ORIGIN, `PAYMENT_MODE=live`, `PAYMENT_LIVE_ENABLED=true`, `PAYMENT_LIVE_PUBLIC=false`, set `PAYMENT_LIVE_PILOT_USER_ID` to one approved pilot user's numeric users.user_id, `PAYMENT_PAUSE_NEW=false`, `PAYMENT_MAX_LIVE_PAISE=1000`, payment worker role password and live credential JSON. In live config never reuse console OTP, test keys or development DB secrets. `PAYMENT_REFUNDS_ENABLED=false` until explicitly approved. Use DB TLS or secure network as appropriate and dedicated service credentials.
4. Run backend and worker on private staging. Whitelist the HTTPS pilot frontend host with Cashfree. To test without React, use `node scripts/test-payment-live-pilot.mjs` on staging; bind is loopback 127.0.0.1:5173 (override PAYMENT_PILOT_CHECKOUT_PORT if required). Configure HTTPS reverse proxy for FRONTEND_URL to that port; preserve Host and overwrite X-Forwarded-Proto=https. Limit access by network/IP if possible; helper generates temporary Basic-auth login for browser, never share it or log it. Example Nginx location for existing HTTPS pilot virtual host (not a complete TLS config):
```nginx
location / {
    proxy_pass http://127.0.0.1:5173;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header Authorization $http_authorization;
}
```
Register the API's separate public HTTPS webhook URL, never expose the private pilot helper through the API origin. The helper accepts only one configured actual member, PRIVATE_PILOT and <= INR 10; requires explicit CREATE LIVE ORDER confirmation. Browser payment is a real charge; operator or authorized payer explicitly clicks Pay and completes through Cashfree. No auto payment.
5. Confirm Cashfree Dashboard successful payment and backend subscription, order and transaction IDs, receipt email. Settlement is separate: wait for actual bank-credit schedule, find settlement UTR and match the net bank credit to the Cashfree Dashboard payment/settlement report (provider may batch several transactions). Batch 11 reads latest linked settlement when available. Do not confuse PAID with SETTLED, or provider settlement status with a verified bank statement. Fees/taxes/settlement timings may apply even for a small transaction.
6. If a refund test is approved, execute owner-only full refund example and enable refund dispatch; verify actual customer account reversal using original funding method. Provider fees may not be returned. Stop helper and hide test plan; retain all real transaction records. Pause new payments (PAYMENT_PAUSE_NEW=true) instead of disabling worker while real transactions/refunds remain pending.
7. Only after a successful sandbox, private real pilot, refund/settlement verification, security review and operational monitoring, use live settings in actual production, explicitly release PAYMENT_LIVE_PUBLIC=true, restore appropriate amount cap, use four existing published plans (no pilot plan in public DB). Cashfree approval, bank credit and production deployment are not done by this ZIP.

## 6. Multiple receiver accounts / future communities

Each verified merchant account uses distinct code ACCOUNT_A_TEST, ACCOUNT_B_TEST, ACCOUNT_A_LIVE, ACCOUNT_B_LIVE etc. For each: onboard via Cashfree, verify settlement bank and domain, get account-specific keys, load secrets. Database stores IDs, merchant reference, status/primary selection, not bank numbers/API secrets. The same MID may have only one provider-approved settlement configuration; changing settlement bank for a MID must be done with Cashfree and confirmed. A local DB change cannot arbitrarily reroute a merchant's bank transfer.

Once B is already configured/enabled in both HTTP app and worker, switch:
```sql
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
SELECT namma_devanga_matrimony.set_primary_payment_account('live','ACCOUNT_B_LIVE');
COMMIT;
```
No redeploy/restart for primary switch between pre-provisioned accounts. New credentials in .env require service restart (or a future approved runtime secret-store integration). Previously reserved orders/refunds use their original account and App-ID fingerprint, even if account is disabled as primary. Preserve old credentials until fully reconciled. Do not rotate App ID by overwriting historical account code. New merchant ID => new account code. Every receiver change is audited.

Future separate community repos/DB schemas reuse provider adapter. Replace community identifiers/schema/return path, isolate session, secrets and orders, use distinct globally unique order prefix/UUIDs and correct webhook URLs. If sharing a merchant, coordinate gateway limits and reporting; no additional introductory offer merely from new websites under same PAN/bank.

## 7. Payment lifecycle and safety

- POST reserves authoritative price and plan terms in paise; no extra GST or fee to member. Async worker creates gateway order using stable server UUID idempotency key, never switches merchant on uncertain result.
- Webhook raw body signature HMAC and timestamp check, durable digest dedup; order/customer/amount/currency/payment ID/status/capture/method are independently rechecked through Cashfree REST API. Frontend callback is not proof.
- Transactional fulfillment and unique activation reference, existing one-active-plan DB constraint, one receipt event per order. Existing plan snapshots/contacts retained. Browser closes or network fails: worker keeps reconciling.
- Failed payment attempt is not terminal while gateway order remains payable/pending. Never retry actual card/UPI debit from backend automatically. A genuine bank debit without merchant confirmation is handled by provider/bank reversal; keep pending or REVIEW and contact provider. Fulfill paid membership before settlement (settlement can be delayed); never refund merely because bank settlement is still pending.
- DBA-only single full refund request and worker verification before dispatch. Real refund disabled by default; use stable refund ID + idempotency key to original merchant. Successful full refund cancels that term, retains financial history. Partial, multiple captures, manual external refunds, disputes, chargebacks and ambiguous/refused refunds need separate operational review; do not blindly retry/force status. Use the original gateway dashboard to reconcile, and ensure entitlements are reviewed by authorized operators. Automatic chargeback enforcement, partial refunds and automated refund notification emails are not included. Refund status visible via order API.
- The application login cannot activate payment, write provider payment records or request refund. Separate worker role can perform restricted reconciliation. Provider API keys still must be protected (prod secret injection into worker and webhook verification process, least privilege, verified HTTPS).
- Production reverse proxy: enforce body/connection limits, rate-limit public webhook requests at edge without blocking legitimate Cashfree retries, HTTPS, firewall, restrict DBA role, access logs without sensitive payloads, monitor review/pending/queue and provider rate-limit signals. Logs must not log card/UPI PIN/OTP/raw callback. Back up encrypted DB and retain receipts as required. Existing PostgreSQL request limits apply by member; order history cursor pagination, worker due-date indexes; no photo loads in payment paths. Start with one worker per community/environment (DB advisory lock). Load test job throughput and gateway quotas; high profile counts do not prove high simultaneous payment capacity.
- Schedule the worker and existing email worker as separate monitored services (one DB worker advisory lock per environment); stop graceful, alert stale rows, failures, unusual charges and settlement differences. If you pause checkout use PAYMENT_PAUSE_NEW, not PAYMENT_MODE=disabled while payments outstanding. Worker reconciles pending orders at intervals, paid orders hourly then daily; very old expired orders only via webhook/manual requeue.
- No guarantee of zero failures or immune to cyberattacks. Production acceptance requires real PostgreSQL migration/concurrency tests, Cashfree sandbox and approved real pilot, independent review, alerting and periodic reconciliation of all settlements/chargebacks against provider/bank records.

## 8. Tests

Run `node --test tests/*.test.mjs` from merged backend. Existing tests plus new tests include mocked gateway, amount validation, request-key stability, raw signature tampering, captured/pending/failed/duplicate states, refund checks, settlement parsing, configuration and route restrictions. Tests are not actual bank transactions or a full PostgreSQL integration test. See API contract in docs.
