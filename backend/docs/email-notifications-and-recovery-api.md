# Batch 13 frontend integration contract

All email actions are constructed from the preconfigured trusted FRONTEND_URL, never from a request header, query parameter, or raw editable URL. Production requires HTTPS; no trailing slash. Fixed proposed frontend routes (must wire up during Phase 15):

| Email | UI destination |
|---|---|
| Profile approved | /login |
| Profile rejected | /#contact |
| Interest digest | /interests?tab=received |
| Interest accepted | /interests?tab=accepted |
| Payment, unsuccessful, refund receipt | /payments/receipt/:orderId |
| Plan expiry / expired | /membership-plans |
| Password reset | /reset-password#token=opaqueToken |

The receipt route requires normal member authentication, then calls existing GET /api/v1/payments/orders/:orderId. It must show only authorized own-order information and current server status; never accept user supplied amount or activate plan from email. No PDF endpoint added. Users may print the receipt screen later. The payment gateway must be configured in the intended environment before live/payment API validation.

## Password reset (members only)

POST /api/v1/auth/forgot-password
Content-Type: application/json
X-NDM-Client: web

```json
{"email":"member@example.test"}
```

Returns 200 with identical generic message whether eligible or absent (account quota also generic). IP abuse can yield 429. Invalid schema yields 400. If an eligible active, approved, verified member exists, one durable security notification is queued. Admin, suspended/rejected/pending or unverified users cannot use this flow. Account-specific quota 3/hour, IP 20/hour with DB counters and extra DB bound. Minimum response delay 300ms reduces obvious timing difference but is not a guarantee against sophisticated side channels.

Run email notification worker. In development console mode its terminal prints the actual local reset link. Queue requests must be dispatched within 30 minutes. Reset token is randomly generated at dispatch, 32 bytes, SHA-256 digest only persisted; expiry defaults to 15 minutes and is configurable 5–30. Token is per environment, user, current verified address, single-use; no token logged in production. SMTP quota exhaustion defers security event for one minute; a request delayed beyond queue validity is skipped. Never send a raw token to logs, analytics or error monitoring. Do not auto-send a new request when clicking a link or loading a page.

POST /api/v1/auth/reset-password
Content-Type: application/json
X-NDM-Client: web

```json
{"token":"opaque-43-character-base64url-value-from-link","password":"new-password","confirmPassword":"new-password"}
```

On successful reset the database atomically replaces MEMBER password hash, consumes all outstanding reset requests for user and revokes existing sessions. Return 200, clear browser refresh cookie, redirect to login manually. Invalid/expired/replayed token yields 400 with INVALID_RESET_TOKEN. Invalid body/password yields 400 INVALID_RESET_INPUT; IP/token abuse yields 429. Password policy matches existing biodata (min 8 characters, max 128 UTF-8 bytes); admin login/password policies unchanged. No admin reset, no public generic send-email API, no public staff creation.

Frontend requirements: extract token from location.hash into memory, immediately remove fragment with history.replaceState; no local/session storage, no analytics/third-party scripts, Referrer-Policy: no-referrer. POST only after new password and confirmation entered. Do not log token/password or include token in navigation/query string. CORS and X-NDM-Client remain as existing auth. Do not automatically login following reset.

Development test: request reset for an existing approved fictional @example.test member using Postman/curl (backend localhost:5000), run worker --once with console mode and copy the terminal's local reset token. POST reset JSON with that token, then assert old password no longer works, new password works, prior sessions fail, reuse token returns 400. Do not test using real production members or secrets. If no approved fictional member exists, skip until UI fixtures are created. No Cashfree setup required.

Security design guided by OWASP Forgot Password Cheat Sheet (https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html). Before production validate live DB migrations, abuse controls, SMTP provider configuration, frontend recovery flow, digest and payment reconciliation with appropriate test data.
