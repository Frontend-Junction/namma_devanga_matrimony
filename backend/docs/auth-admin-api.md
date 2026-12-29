# Batch 7 — Auth and admin API contract

Backend base URL: http://localhost:5000/api/v1
For actual backend PORT use your existing configured value.

## Authentication headers

For POST /auth/login, /auth/admin/login, /auth/refresh and /auth/logout:
    X-NDM-Client: web
    Content-Type: application/json (login bodies only)
Browser: use credentials:"include"; do not set Cookie manually. Browser sends
Origin automatically. Calls from other origins are rejected. All protected
GET/PATCH requests:
    Authorization: Bearer <accessToken>
In Postman keep cookies enabled; refresh and logout use its cookie jar.
Start with localhost for all URLs; do not mix hostnames. Login sessions use
the configured host-only HttpOnly refresh cookie scoped to /api/v1/auth.
No access cookie is used for protected API authorization.

### POST /auth/login

```json
{"email":"member@example.test","password":"YourMemberPassword"}
```

Only an ACTIVE MEMBER with APPROVED profile and verified email/mobile can log
in. In production the recorded verification modes must be SMTP and SMS.
The email is case-insensitive (lowercase normalization). No login OTP is needed
for ordinary members in this batch; registration already verifies contacts.

200 example (actual timestamps and token differ):
```json
{
  "success": true,
  "message": "Signed in successfully.",
  "data": {
    "accessToken": "signed.jwt.value",
    "accessTokenExpiresAt": "2026-12-29T12:15:00.000Z",
    "sessionExpiresAt": "2027-01-05T12:00:00.000Z",
    "user": {
      "userId": "123",
      "role": "MEMBER",
      "email": "member@example.test",
      "matrimonyId": "NDM00000001",
      "fullName": "Example Member",
      "approvalStatus": "APPROVED"
    }
  }
}
```
The refresh token is in an HttpOnly Set-Cookie header, NOT in JSON.
403 PROFILE_PENDING_REVIEW or PROFILE_REJECTED only after correct credentials.
401 INVALID_CREDENTIALS for wrong email/password, role mismatch or admin MFA failure.
403 ACCOUNT_UNAVAILABLE for suspended/disabled member; other eligibility errors as appropriate.

### POST /auth/admin/login

Current React login uses server-configured `ADMIN_MFA_MODE=password_only`:

```json
{"email":"admin@example.test","password":"YourAdminPassword"}
```

No TOTP field in password-only mode. With explicitly configured `totp` mode
an enrolled admin must send the additional string field `"totp":"012345"`.
The current React login card does not implement TOTP input. Admin user summary
has userId, role and email, no member profile. The default admin session has
a two-hour absolute expiry. In TOTP mode a valid code is consumed once.

## Admin account creation APIs

Both bodies use JSON and `X-NDM-Client: web`:
```json
{"email":"new-admin@example.test","password":"YourNewAdminPassword","confirmPassword":"YourNewAdminPassword"}
```

No client setup-code, role, user ID or approval-status field is accepted.
Admin password must be at least 10 characters and at most 128 UTF-8 bytes.
Scrypt hash is computed on the server; no plaintext is persisted.

- POST /admin/setup: first admin ONLY, NODE_ENV=development, explicit
  ADMIN_BOOTSTRAP_ENABLED=true, backend-only ADMIN_BOOTSTRAP_CODE issued once
  by DBA, exact trusted localhost Origin and Host, direct loopback connection,
  no proxy headers. This is called by the localhost UI, not a public endpoint.
  PostgreSQL consumes the valid code in the same transaction as creation/audit
  and refuses after any ADMIN exists. Not enabled on a public/production service.
- POST /admin/accounts: additional administrator ONLY, Bearer JWT and live
  ADMIN session required. No setup code or local restriction for an authenticated
  admin. Password-only mode required for web creation.

201 data: userId, email, role=ADMIN, accountStatus=ACTIVE.
400 invalid input, 403 disabled/forbidden/setup unavailable, 409 duplicate email,
429 rate limited. The runtime role cannot directly insert ADMIN role or promote
members. Both successful web creation paths add an admin_creation_history row.
The signed-out login page intentionally has no Create Admin link.

### GET /auth/me

Bearer access token. Returns current user summary in data. No password or photo
bytes. Current account, session, approval and role checked server-side.

### POST /auth/refresh

No request body. Required custom header and current HttpOnly cookie.
No Bearer token required. Returns accessToken, accessTokenExpiresAt,
sessionExpiresAt, user and new Set-Cookie. Old refresh hash is marked used.
Reusing an old refresh credential revokes that whole session and returns 401;
all associated access JWTs will then fail. Do not refresh concurrently.
Expiry is absolute, not extended by refresh. 401 → require sign-in.

### POST /auth/logout

No body. Custom header plus refresh cookie and/or bearer access token.
The database session is revoked, cookie cleared, returns 200. Subsequent calls
with the old access JWT return 401. Logout is idempotent, and a refresh cookie
can revoke the session even if access JWT expired. For a network/DB error,
retry logout before assuming the server session is revoked.

### Frontend integration

The included administrator portal keeps access JWT only in memory and requires
sign-in after reload or access-token expiry. Member UI hookup is future work.
For future refresh integration, on browser reload use refresh
once and update session state on success; if 401 show login. For cross-tab
safety coordinate refresh (e.g., Web Locks API and retry logic) rather than
calling refresh simultaneously. Strict replay detection can otherwise log you out.
Use a credentialed fetch and the same-site API host. Example:

```js
const response = await fetch(API_BASE + "/auth/login", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-NDM-Client": "web",
  },
  body: JSON.stringify({ email, password }),
});
const result = await response.json();
if (!response.ok) throw new Error(result.message);
// Store result.data.accessToken in memory, not localStorage.
```

On successful refresh replace the in-memory access token. For protected calls:
Authorization: Bearer <inMemoryAccessToken>. On logout clear user and token
state after successful server response, navigate home. No password, JWT refresh
credential, or real OTP should be written to Redux persistence or logs.

## Admin review APIs

All require **ADMIN bearer** with an active session and the configured admin authentication method (email/password, plus TOTP only if enabled).
An approved MEMBER bearer receives 403; no valid session receives 401.

### GET /admin/profiles?status=PENDING&page=1&pageSize=20

status: PENDING (default), APPROVED, REJECTED, ALL. page: 1–500;
pageSize: 1–50. Optional matrimonyId exact filter.
Returns:
```json
{
  "success": true,
  "message": "Profiles retrieved.",
  "data": {
    "page": 1,
    "pageSize": 20,
    "total": 1,
    "profiles": [{
      "matrimonyId": "NDM00000001",
      "fullName": "Fictional Candidate",
      "approvalStatus": "PENDING",
      "createdAt": "2026-12-29T10:00:00.000Z",
      "reviewedAt": null,
      "currentCity": "Bengaluru",
      "dateOfBirth": "1997-04-09",
      "gender": "Male (Groom)",
      "caste": "Devanga",
      "accountStatus": "ACTIVE",
      "emailVerificationMode": "DEV",
      "mobileVerificationMode": "DEV"
    }]
  }
}
```

### GET /admin/profiles/NDM00000001

Return profile controls, consent, verification evidence, review history, all
known Batch 6 biodata fields as values (master IDs for dropdown fields),
corresponding DB labels under labels, and photos metadata. The profile's contact
details are available only to the authenticated reviewing admin here. No
password hash, token, auth secret or image byte array in this response.

photos[] fields: photoId, position, isPrimary, mimeType, sizeBytes, width, height,
url. Render using authenticated image fetch -> blob URL (not a public img URL),
revoke blob URLs on cleanup.

### GET /admin/profiles/NDM00000001/photos/1

Protected binary image endpoint. Use bearer access token, not an ID alone.
A photo ID belonging to another profile returns 404. No public photo serving.

### PATCH /admin/profiles/NDM00000001/review

Approval:
```json
{"decision":"APPROVED"}
```

Rejection:
```json
{"decision":"REJECTED","reason":"Required details could not be verified."}
```
The review reason is required for rejection and limited to 500 characters.
The server derives the reviewer from the live admin session, never from body.
Only PENDING may be reviewed; a second decision returns 409.
200 example:
```json
{
  "success": true,
  "message": "Profile approved.",
  "data": {
    "matrimonyId": "NDM00000001",
    "approvalStatus": "APPROVED",
    "reviewedAt": "2026-12-29T12:00:00.000Z",
    "reviewId": "1",
    "notificationQueued": true
  }
}
```
A queued notification is not proof of email delivery. The existing Batch 5
worker sends approved/rejected notifications according to environment and quotas.
No account review can be approved in production using DEV proof.

## Response codes

| HTTP | Example code |
|---|---|
| 400 | INVALID_LOGIN_INPUT, INVALID_ADMIN_INPUT |
| 401 | INVALID_CREDENTIALS, AUTH_REQUIRED, INVALID_ACCESS_TOKEN, INVALID_SESSION |
| 403 | PROFILE_PENDING_REVIEW, PROFILE_REJECTED, ACCOUNT_UNAVAILABLE, CONTACT_VERIFICATION_REQUIRED, FORBIDDEN, UNTRUSTED_ORIGIN |
| 404 | PROFILE_NOT_FOUND, PHOTO_NOT_FOUND |
| 409 | PROFILE_ALREADY_REVIEWED, PROFILE_NOT_ELIGIBLE |
| 415 | UNSUPPORTED_MEDIA_TYPE |
| 429 | AUTH_RATE_LIMITED |
| 503 | AUTH_BUSY |
| 500 | Unexpected error; never expose database errors, credentials or tokens |

The pre-existing error middleware returns the same success/message/code/errors
format. A protected request never trusts client-supplied role or profile status.
