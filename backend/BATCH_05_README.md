# Batch 5 revised — environment-based OTP, notifications and payment account registry

This is the COMPLETE revised Batch 5, including the original accounts and OTP
migration. It is designed to merge into your existing backend (Batches 1–4).
No frontend changes, no payment is created, and no external service is contacted
by copying/installing this batch. It preserves the existing OTP API and field
names. Registration, profile approval, login, interests, payment orders/webhooks
and expiry scheduling are later batches; the queue and payment registry are
internal foundations only.

## 1. Install, without replacing your current project
1. Back up/commit your existing source code (do not commit secrets).
2. Extract this archive and merge the included backend folder into
   D:\Matrimony_Websites\Github\namma_devanga_matrimony\backend.
   Copy ONLY the included files. Do not delete any existing folders.
   This intentionally replaces the Batch 5 environment, OTP and delivery files,
   and retains known Batch 4 master routes. Compare routes/index.js if you
   customized it locally; keep any additional routes.
3. Do NOT replace or delete your existing .env, package.json or package-lock.json.
   This package does not contain those files. .env.example and
   .env.production.example are templates. Preserve existing DB credentials,
   current OTP_HMAC_SECRET, Nodemon scripts and other custom .env values.
4. In the VS Code backend terminal, run:
       npm install nodemailer
   Existing Express, pg, dotenv and Zod dependencies must be installed from
   Batches 1–4. Native fetch is built into your Node 22+ version.
5. If you have not already generated your OTP HMAC secret:
       node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   Paste the output as OTP_HMAC_SECRET in .env. Never disclose the value.
   Rotation invalidates outstanding OTPs and resets hashed rate-limit identities.

## 2. Database migration — pgAdmin (namma_matrimony)
Connect as postgres administrator. Use the existing community schema and role.
First check:
    SELECT to_regclass('namma_devanga_matrimony.users'),
           to_regclass('namma_devanga_matrimony.registration_sessions'),
           to_regclass('namma_devanga_matrimony.delivery_attempts');
- If the first two are NULL, execute the included
  database/migrations/devanga/002_create_accounts_and_otp.sql once.
- If you already successfully applied original Batch 5 migration 002, DO NOT
  run it again. If only some 002 tables exist, stop and inspect the schema.
- Execute database/migrations/devanga/003_create_delivery_and_payment_config.sql
  once (if delivery_attempts is absent). These migrations are transactional,
  not destructive; avoid rerunning completed migrations.
- Run database/verification/002_verify_accounts_and_otp.sql and
  database/verification/003_verify_delivery_and_payment_config.sql.
  003 expects 3 new tables and privileges true,true,false,false.
  Database role namma_devanga_app cannot change payment account selection.
  If 003 tables already exist from an intermediate manual attempt, inspect them
  before running it again rather than dropping any data.

## 3. Local development
Merge the Batch 5 keys from .env.example into your actual .env. Set:
    NODE_ENV=development
    SMS_MODE=console
    EMAIL_MODE=console
    GCM_ALLOW_PAID_SEND=false
    GCM_CONTRACT_CONFIRMED=false
    PAYMENT_MODE=disabled
    SMS_DAILY_LIMIT=50
    EMAIL_DAILY_LIMIT=280
    EMAIL_OTP_DAILY_LIMIT=200
    EMAIL_NOTIFICATION_DAILY_LIMIT=60

Keep your DB and existing OTP_HMAC_SECRET. Start npm run dev; changes to .env
require restarting Node/Nodemon (type rs if supported). The frontend will later
use the same API for both local and production. Codes printed in the VS Code
terminal are simulated; no real SMS/email is sent, and DEV proofs are not real.

### Test existing OTP endpoints (PowerShell in second terminal)
    $base = "http://localhost:5000/api/v1"
    $s = Invoke-RestMethod -Method Post -Uri "$base/otp/session" -ContentType "application/json" -Body '{}'
    $headers = @{ Authorization = "Bearer $($s.data.registrationToken)" }
    $email = @{ channel = "email"; destination = "member@example.test" } | ConvertTo-Json
    Invoke-RestMethod -Method Post -Uri "$base/otp/send" -Headers $headers -ContentType "application/json" -Body $email
    $code = Read-Host "Enter email test OTP"
    $verify = @{ channel = "email"; otp = $code } | ConvertTo-Json
    Invoke-RestMethod -Method Post -Uri "$base/otp/verify" -Headers $headers -ContentType "application/json" -Body $verify
    $mobile = @{ channel = "mobile"; destination = "9123456789" } | ConvertTo-Json
    Invoke-RestMethod -Method Post -Uri "$base/otp/send" -Headers $headers -ContentType "application/json" -Body $mobile
    $code = Read-Host "Enter mobile test OTP"
    $verify = @{ channel = "mobile"; otp = $code } | ConvertTo-Json
    Invoke-RestMethod -Method Post -Uri "$base/otp/verify" -Headers $headers -ContentType "application/json" -Body $verify
    Invoke-RestMethod -Method Get -Uri "$base/otp/session" -Headers $headers | ConvertTo-Json -Depth 5

Expected: both channels verified:true, verificationMode:"DEV",
realContactVerified:false. Preserve leading zeroes by entering OTP as a string.
OTP is never returned by API. Start new session after two hours. Read the newest
code after a resend. Existing master endpoints are unchanged.

## 4. Brevo production email (can test using YOUR email in development)
- Sign up for a Brevo account and verify the sender/domain. Configure provider's
  DNS authentication instructions (DKIM/SPF/DMARC as applicable).
- Generate an SMTP key (not the API key) and copy the SMTP username.
- Set EMAIL_MODE=brevo, BREVO_SMTP_USER, BREVO_SMTP_KEY, EMAIL_FROM_ADDRESS.
- Existing EMAIL_FROM_NAME defaults to the site name. TLS is enforced on port
  465. Existing gmail support is retained only as an optional mode.
- Restart backend/worker. Repeat email OTP against your own inbox.
- Brevo advertises 300 sends per day on its Free plan. We reserve at most 280
  in any rolling 24h by default across OTP/reset and notifications; 200 security
  / 60 notification slots by default; remaining room is unused buffer. Failed
  or ambiguous requests count towards the reservation. Unsent non-urgent mail
  can be deferred; stale interest notifications are skipped. No automatic paid
  upgrade or paid fallback. Dedicated provider account required for this
  assumption; other apps sharing the same provider account reduce available
  quota. This local DB cap is not a guarantee of provider quota or deliverability.
  Use separate credentials and budgets across future communities or add a
  shared cross-schema quota before sharing an account.

Sources:
https://developers.brevo.com/docs/smtp-integration
https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan

## 5. Get Click Media production mobile SMS
No money is spent in console mode. GET CLICK MEDIA is a paid provider.
The advertised small-volume rate is indicative, not a contractual quote. Ask
for a written quote (minimum recharge/monthly commitment, GST, DLT costs, failed
send costs, template approval, recharge expiry). Register as required, obtain
approved DLT sender ID and OTP message template for FIVE minute OTPs, and ask
for the exact account-specific API endpoint, authentication, payload and
response format. Their two public guides show different illustrative contracts:
  otp_guide: POST https://api.getclickmedia.com/sms/send, x-api-key header,
             digits-only number, type field.
  bulk_v1:   POST https://api.getclickmedia.com/v1/sms/send, Bearer header,
             E.164 number, route field.
The adapter supports both without code changes. Choose GCM_API_VARIANT only
after confirmation, and optionally GCM_API_URL for the confirmed HTTPS endpoint
on a getclickmedia.com domain. If the provider supplies an entirely different
contract, this adapter must be adjusted; do not guess success formats or turn
on flags until confirmed. GCM_RESPONSE_ID_FIELD and GCM_RESPONSE_STATUS_FIELD
support dot-separated JSON fields, GCM_ACCEPTED_STATUSES the exact documented
acceptance statuses. HTTP success alone is NOT enough. For optional DLT entity
fields use GCM_ENTITY_ID and confirmed GCM_ENTITY_ID_FIELD (entityId/entity_id).
The approved message must match exactly, including spacing and brand. Use one
{{OTP}} replacement for the six digits and plain single-part English SMS.
No automatic retries/fallback across contracts: they could incur extra charges.

Only after onboarding, set in the real production .env:
    SMS_MODE=getclickmedia
    GCM_ALLOW_PAID_SEND=true
    GCM_CONTRACT_CONFIRMED=true
    GCM_API_VARIANT=<confirmed otp_guide or bulk_v1>
    GCM_API_KEY=<your own private API key>
    GCM_SENDER_ID=<approved DLT sender>
    GCM_TEMPLATE_ID=<approved numeric template ID>
    GCM_MESSAGE_TEMPLATE="<exact approved message with {{OTP}}>"
    SMS_DAILY_LIMIT=50
All settings take effect after a backend restart. 50 is a conservative default,
not a fixed monthly rupee cap. At an indicative ₹0.12, 50 SMS/day is ₹6/day
before taxes, plus provider/DLT fees. Set provider-side spend controls too.
A disabled provider returns 503, not false verification. Paid mode can also
be tested locally after opt-in, but will use real provider credits. Test only
your own mobile number. Acceptance/queued does not guarantee handset delivery.

Public guides:
https://getclickmedia.com/blog/otp-sms-api-integration-guide
https://getclickmedia.com/bulk-sms-api
https://getclickmedia.com/otp-sms-pricing

## 6. Important email notifications (internal foundation)
Queue event types:
- PROFILE_APPROVED / PROFILE_REJECTED (no registration receipt)
- INTEREST_RECEIVED (first per recipient per IST calendar day; NOT a digest)
- INTEREST_ACCEPTED
- PAYMENT_SUCCESS / PAYMENT_FAILED (after trusted gateway decision)
- PLAN_EXPIRING_7D / PLAN_EXPIRING_1D / PLAN_EXPIRED

EMAIL_NOTIFICATION_EVENTS selects the enabled types, comma-separated. Empty
string disables all non-security notification events. OTP is independent.
The queue deduplicates using stable event IDs plus recipient. In the later
business modules, enqueue within the same transaction that commits an approval,
interest or payment. Do not enqueue based on an untrusted browser signal.
Example (future business module, after updating trusted review state):
    await sendProfileApprovedEmail(client, verifiedEmail, "review:" + reviewId);
For expiry reminders use queueNotification with eventType + stable subscription
and reminder ID. The scheduler/real event integrations are not added yet.
The approval helper now queues rather than sending synchronously. Original
Batch 5 did not wire it to any events, so no current route is affected.
Future forgot-password OTP uses security quota (category:"SECURITY"), not this
queue. Full password-reset endpoints and dedicated templates come later.

Optional worker in a separate terminal:
    node src/workers/emailNotificationWorker.js --once
or continuously:
    node src/workers/emailNotificationWorker.js
Configure poll interval EMAIL_WORKER_POLL_MS in .env. Stop with Ctrl+C.
No notification queues automatically until future trusted event modules call the
helpers. The worker supports multiple instances with SKIP LOCKED; it prioritizes
approval/payment, then expiry, then interest. Quota-limited work is deferred.
Console deliveries are marked SIMULATED, never SENT. On ambiguous failures or
process crash during a send, the row remains FAILED or SENDING, respectively;
inspect the provider before deciding whether to requeue. This favors avoiding
duplicate mail over guaranteed delivery. No automatic retry on ambiguous sends.
Run database/maintenance/002_review_delivery_queue.sql for diagnostics.
Plan retention/cleanup of completed notification records and old attempts later.

## 7. Payment gateway multiple accounts — configuration only
The database registry supports any number of approved merchant gateway accounts,
with separate primary TEST and LIVE selections. Ordinary bank-account numbers
or UPI IDs are not stored here. The payment provider controls the actual
settlement bank account; verify each merchant's KYC and permitted settlement
destination. If a provider uses one merchant account with multiple settlement
accounts, its own API/approval controls how those are switched.

payment_gateway_accounts fields:
  payment_account_id, account_code, display_name, provider_code, environment,
  merchant_reference, is_enabled, is_primary, timestamps.

Unique index enforces at most one primary per environment. It is intentional
that zero primary is possible while disabled or unconfigured. No seed accounts
are created. The application DB user has SELECT only. Owner/admin changes it
using the SQL function; SQL exception rolls back a failed switch.
See database/examples/001_configure_payment_accounts.sql (commented examples).
After approved merchant account rows and credentials exist, switch using:
    BEGIN;
    SET LOCAL ROLE namma_devanga_owner;
    SELECT namma_devanga_matrimony.set_primary_payment_account('live','ACCOUNT_B_LIVE');
    COMMIT;
Any candidate account must already be enabled and belong to the selected mode.
View is_primary with the SELECT provided in the example. No code changes for
switching the primary, and no restart needed for future per-order DB lookup.
Never change the original payment's account after checkout is created.

Credentials stay in server environment (production AWS secret injection later),
never in PostgreSQL, frontend, ZIP or Git. Future .env examples:
    PAYMENT_ACCOUNT_ACCOUNT_A_TEST='{"keyId":"...","keySecret":"...","webhookSecret":"..."}'
    PAYMENT_ACCOUNT_ACCOUNT_B_TEST='{"keyId":"...","keySecret":"...","webhookSecret":"..."}'
Actual fields depend on selected payment provider. Future adapter will verify
provider-specific credentials and merchant identity before creating a payment.
PAYMENT_MODE=disabled is current default. Registry/helper exist only; no
payment provider has been selected, no checkout, API, money movement,
subscriptions, webhooks or email triggers implemented here. At payment batch,
persist payment_account_id on each order before checkout, enforce idempotency,
verify provider signatures with the ORIGINAL account's webhook key, validate
amount/currency/status server-side, reconcile refunds and activate subscriptions
in a transaction. Do not reroute pending payments when primary changes.
Payment success notifications must be queued only after verified success.
Transaction fees are independent of SMS/email costs.

## 8. Production checklist
Use .env.production.example as a template only; fill real HTTPS origin and
database credentials. Do not reuse local database/DEV proof data. Production
rejects console mode; until SMS onboarding, SMS_MODE=disabled blocks mobile OTP.
Actual paid SMS requires BOTH activation flags and valid configuration.
Use HTTPS, configure proxy forwarding correctly for rate limiting, implement
CAPTCHA/abuse monitoring and deploy behind trusted networking; keep existing
five-minute OTP, 60-second resend cooldown, max five attempts and HMAC storage.
Deployment architecture must verify real SMTP + SMS contact proof, active member
account and admin APPROVED profile before login. Batch 6 must atomically lock
registration proof, insert the user/profile and consume the proof. Keep logs
private; never log real OTPs, API keys or full provider error responses.
If you change .env restart both server and worker. DB primary changes are read
at order creation (future gateway module), not captured at startup.

## 9. Tests and limitations
Run from backend:
    node --test tests/*.test.mjs
All 16 pure/mocked tests passed in the packaging environment. Included JS
files passed node --check. These tests simulate provider responses and SQL
repository behavior. Live PostgreSQL migrations, Zod environment loading with
your installed dependencies, Brevo delivery, and Get Click Media sending have
not been exercised against actual credentials. No network messages, payments
or database changes were made on your machine. Validate the migration and
console workflow locally before continuing to Batch 6.
