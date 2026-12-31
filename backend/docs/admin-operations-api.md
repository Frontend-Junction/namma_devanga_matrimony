# Batch 12 API contract

Base URL in development: http://localhost:5000/api/v1.
All success responses: {"success":true,"message":"Success","data":...}. Errors follow existing AppError response (400, 401, 403, 404, 409, 429, 503). Supply current access JWT as Authorization: Bearer token (same existing auth). For PUT/PATCH/POST supply Content-Type: application/json and X-NDM-Client: web from allowed frontend origin; no other origins. No real admin or member credentials or tokens in examples. Reuse the existing refresh-cookie workflow.

## Administrator — /admin/operations

Every path requires an authenticated ADMIN; existing /admin/profiles and review endpoints are not replaced. Dashboard/plan/closure/audit requests per admin: 60 reads/minute, 15 writes/minute across all Batch 12 admin operations. Pagination limit=25 default, 1–100; send returned nextCursor as before, not a page offset. ID lists descend. Do not carry cursors between changed filters. When null, no further page.

| Method | Path | Purpose |
|---|---|---|
| GET | /dashboard | Last computed snapshot, paymentEnvironment, calculatedAt, metrics (null before first refresh) |
| GET | /plans | Four managed paid plans including unpublished and catalogVersion |
| PUT | /plans/:planCode | Replace editable plan fields, with expectedVersion |
| GET | /subscriptions | Stored status, effective status, plan/contact counts |
| GET | /closure-requests | Pending or reviewed closure requests |
| PATCH | /closure-requests/:requestId | Approve/reject; closure only cancels term |
| PATCH | /members/:matrimonyId/status | Suspend/restore member and revoke sessions |
| GET | /orders | Payment history in current environment (test in development, live in production) |
| GET | /orders/:orderId | Detailed payment, up to 100 transactions and 100 settlement records, refund status |
| GET | /audit | Admin mutation history, not DBA manual updates |

### Dashboard
Example shape (illustrative zero counts, not actual data):
```json
{
  "paymentEnvironment": "test",
  "calculatedAt": "2026-12-30T07:00:00.000Z",
  "metrics": {
    "profiles": {"total":0,"pending":0,"approved":0,"rejected":0},
    "subscriptions": {"active":0,"expiringNext7Days":0},
    "payments": {"queued":0,"pending":0,"review":0,"paid":0,"refunded":0},
    "pendingClosures":0,"suspendedMembers":0,"dueLifecycleJobs":0
  }
}
```
Display last updated time, show unavailable rather than zero if metrics null. Snapshot counts are not revenue, and PAID does not mean bank settlement. Do not poll aggressively; default refresh 15 minutes.

### Plan update
Example PUT /admin/operations/plans/UNTIL_MARRIED (get expectedVersion from GET response, never hardcode it):
```json
{
  "expectedVersion": "1",
  "displayName": "Jeevana Sangathi",
  "priceInr": "2999.00",
  "validityType": "UNTIL_MARRIED",
  "durationMonths": null,
  "contactLimit": 350,
  "relationshipManager": true,
  "description": {
    "intro": "Your journey, your pace. Find a lifelong companion within our Devanga community.",
    "highlights": ["Take time to build a meaningful connection"]
  },
  "badgeText": "No fixed expiry",
  "isPublished": true,
  "sortOrder": 40
}
```
Four codes are THREE_MONTHS, SIX_MONTHS, ONE_YEAR, UNTIL_MARRIED. FREE and private test pilot cannot be edited through this API. All fields required: null for durationMonths in UNTIL_MARRIED or integer 1–120 in MONTHS; null priceInr only when not published; price decimal string positive at most 10,000,000 INR; contactLimit 0–100000; name 1–100 chars, text description intro max 1000 chars, at most 12 highlights of 1–300 chars, badge null or max 60 chars, sort 0–10000. Boolean flags only; no unexpected fields. Server returns planSummary with priceInr (numeric), pricePaise, generated safe descriptionHtml, benefits, catalogVersion as text. Render description as plain text elements or the escaped generated markup, not arbitrary raw HTML. 409 if expectedVersion differs; refetch. Payable amount is determined server side. Purchased snapshots stay fixed. The existing relationshipManager boolean only controls whether the plan benefits include the dedicated relationship manager description. It is not a staff or assignment module.

### List subscriptions

GET /admin/operations/subscriptions?status=ACTIVE&limit=25, optional filters status ACTIVE/EXPIRED/CANCELLED (persisted DB status), matrimonyId. Response data {items:[...],nextCursor:null} where items include subscriptionId (string), matrimonyId, planCode, planName, storedStatus, status (effective at read), validityType, startsAt, endsAt, cancelledAt, amountPaise, amountInr, contactUsage {limit,used,remaining}. At exact end time effective status becomes EXPIRED even if pending worker has not changed storedStatus.

### Closure and member moderation

GET /closure-requests?status=PENDING: data.items contain requestId,subscriptionId,matrimonyId,reason,status,createdAt,reviewedAt,reviewNote. Only review explicit member requests; never silently remove purchased benefits. Member review note is visible to that member; no sensitive internal notes there.

PATCH /closure-requests/123
```json
{"decision":"APPROVED","note":"Your requested membership closure has been completed."}
```
Decision APPROVED/REJECTED, note nonempty and max 300 chars. Returns requestId, status, automaticRefund:false. If refund has already cancelled a term, do not approve an ineligible closure; reject with explanation. No change to payment ledger. Closure doesn't hide/delete biodata. Handle voluntary account/profile deactivation separately.

PATCH /members/NDM00000001/status (example ID only)
```json
{"expectedStatus":"ACTIVE","status":"SUSPENDED","reason":"Profile requires further verification."}
```
To restore, expectedStatus SUSPENDED, status ACTIVE. Only existing member profiles are eligible; DISABLED requires separate DBA workflow. Reason max 300 chars. Prior sessions revoked; restore does not make unapproved profiles approved. Paid term/credits remain under original terms, and no automated refund is issued. Service returns matrimonyId,accountStatus,previousSessionsRevoked.

### Financial operations

GET /orders?status=REVIEW&limit=25, optional matrimonyId, status QUEUED/PENDING/EXPIRED/PAID/REVIEW/REFUNDED, cursor by previous orderId (looks up actual timestamp in DB). data.items safe summaries, including payment environment, account code, plan name, authoritative INR amount, status, gateway order ID, timestamps. GET /orders/:orderId adds transactionId/captured/status/amount, refund status/ARN, and settlement ID/UTR/fee/tax/net amounts. Results are bounded and transactionsTruncated/settlementsTruncated flags mark 100+ records. Do not expose detailed finance records to normal members. Read-only: no new initiate/force payment/refund route. Refer to B11 for verified reconciliation and DBA refund procedures. Provider status, UTR and bank credit reconciliation remain separate.

GET /audit?limit=25: actor ID, action, reference, details, createdAt; never edit/delete audit records using app role.

## Member — /members/membership/lifecycle

The existing /members/membership and /membership/history still handle subscriptions/contacts. This new endpoint helps the future member UI show membership closure status. All requests require authenticated approved MEMBER and existing session checks. Read 60/min; closure request 5/min.

GET /members/membership/lifecycle:
```json
{
  "subscriptionId":"123",
  "closure":{"eligible":true,"history":[],"automaticRefund":false}
}
```
Fictional example only. Closure history contains the latest 20 own requests; eligible only for own active until-married term without a pending request. Plan descriptions continue to come from the existing membership API.

POST /members/membership/lifecycle/closure-requests:
```json
{"reason":"MARRIED","confirmClosure":true}
```
Reason MARRIED or STOP_SEARCH. UI confirmation should explain loss of paid entitlement if approved and that this flow does not automatically refund payment. It does not waive refund rights. Pending same reason retry returns the same request; conflicting reason returns 409. API response 202; wait for admin decision. User cannot select someone else's subscription or update payment state. Session, photos, saved search, favorites, interests and normal unlimited profile views remain unchanged.
