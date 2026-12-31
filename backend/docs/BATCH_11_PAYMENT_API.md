# Payment API integration for future React development

Root `/api/v1/payments`. Except webhook, member access token required; POST also requires `X-NDM-Client: web` and JSON. Browser may generate UUID request key using crypto.randomUUID() and retain it until an order is known. Do not send amount, price, provider account, status, fee or OTP to the server.

| Method | Path | Purpose |
|---|---|---|
| GET | /options | Actual checkout configuration; UPI/cards flags |
| POST | /orders | Reserve purchase asynchronously, body {"planCode":"THREE_MONTHS"}, Idempotency-Key header (UUID), 202 queued or 200 existing |
| GET | /orders/:orderId | Authenticated owner-only order/receipt/transaction/refund info; paymentSessionId only while payable |
| GET | /orders?pageSize=20&cursor=ndm_... | Own cursor-paginated order history (nextCursor null when complete) |
| POST | /webhooks/cashfree/:accountCode | Cashfree-only signed callback, raw JSON; no member auth |
| GET | /api/v1/members/membership | Existing plan + used/remaining contact credits |
| GET | /api/v1/members/membership/plans | Existing four cards, payable price and purchaseAvailable |

Checkout states: QUEUED (worker creates order); PENDING (if paymentSessionId present, open hosted checkout, otherwise wait); PAID (verified, subscription activated); EXPIRED (provider confirmed no successful/pending attempt); REVIEW (operator must investigate, don't pay again); REFUNDED (verified original-method full refund). Latest per-attempt records distinguish FAILED, USER_DROPPED, PENDING, SUCCESS.

Example React flow later: POST order, poll GET order every 2–5 seconds until session is available; open Cashfree JS SDK v3 using mode sandbox or production from isTestPayment and the returned paymentSessionId. Render plan name, amountInr and zero extra checkout charges. No GST line added. Use provider hosted card/UPI UI, no custom card fields, CVV or UPI PIN handling. SDK close/return is not a trust signal; after redirect GET order repeatedly, show pending if not confirmed. Show receipt from GET only. Refresh membership and credit count when PAID. Preserve order ID for browser refresh or recover from history. Handle 409 unresolved purchase/active plan. Never expose or store App ID/Secret on frontend.

Example local HTTP call after real approved member login:
```http
POST /api/v1/payments/orders
Authorization: Bearer <member-access-token>
X-NDM-Client: web
Idempotency-Key: 1dd4d77a-bdcd-4d58-99a0-7c6105621889
Content-Type: application/json

{"planCode":"ONE_YEAR"}
```

Example logical response:
```json
{"success":true,"message":"Payment order reserved.","data":{"orderId":"ndm_<generated>","planCode":"ONE_YEAR","planName":"Anubandha Premium","amountPaise":199900,"amountInr":1999,"currency":"INR","additionalCheckoutChargePaise":0,"status":"QUEUED","environment":"test","paymentMethods":["upi","cc","dc"],"subscriptionId":null,"paymentSessionId":null,"isTestPayment":true,"transactions":[],"refund":null}}
```

This is an illustrative payload, not an actual generated Cashfree payment session. No HTTP endpoint for marking paid, financial settlement, requesting a refund or changing payout accounts.
