# Revised membership API — prefix /api/v1/members

All endpoints require an approved authenticated member (Bearer access token).
Mutations require X-NDM-Client: web and the existing trusted-origin restrictions.
No payment calls, real charges or subscription activation in this batch.

| Method | Path | Action |
|---|---|---|
| GET | /membership/plans | Flat ordered paid catalog (four cards initially) |
| GET | /membership | Effective plan, status, credit usage, contact sharing |
| GET | /membership/history?page=1&pageSize=20 | Purchased terms and usage |
| POST | /profiles/:matrimonyId/contact | Explicit contact unlock (no body or empty object) |
| PUT | /membership/contact-sharing | Body {"enabled":true/false}; own sharing preference |

The full profile GET never consumes a contact credit. Its additional
contactSharingEnabled property lets the UI hide unavailable contact buttons.
Own profile access remains unmetered.

## Plan card fields
data.plans is an ordered flat array. Each card has planId, planCode,
displayName, kind, pricePaise (null when unset), priceInr, currency, validityType,
durationMonths, validityLabel, contactLimit, relationshipManager,
unlimitedProfileVisits, unlimitedInterests, description (JSON),
descriptionHtml (escaped fixed markup), benefits, badgeText, priceConfigured,
purchaseAvailable (false until Batch 11).
Render the four cards without tabs. Use responsive layout and Namma
maroon/gold branding. All four prices configured. For any future unset price label "Price to be announced".
Do not enable checkout until real payment integration.

## Current membership example (illustrative purchased 6-month term)
```json
{
  "subscriptionId": "81",
  "status": "ACTIVE",
  "usage": { "contacts": { "limit": 100, "used": 26, "remaining": 74 } },
  "contactSharingEnabled": true,
  "purchaseAvailable": false
}
```
Response also contains plan, startsAt and endsAt. Till You Marry endsAt is null.
For Free: subscriptionId null, status FREE, limit/used/remaining 0.
Use usage.contacts for progress bar and update it with unlock response.
No daily reset. Historic terms keep original counts and snapshots.
No quota consumption on browsing. Explicit unlock via POST:
```json
{
  "matrimonyId": "NDM00000057",
  "subscriptionId": "81",
  "contacts": {"mobile": "+919000000000", "email": "fictional@example.test"},
  "newlyUnlocked": true,
  "usage": {"contacts": {"limit": 100, "used": 27, "remaining": 73}}
}
```
Example only, not actual personal details. Repeating a target in the same
active term returns newlyUnlocked=false and no new debit. A lost response may
be retried. Display a confirmation before first contact request. Never cache
or prefetch contact responses. Respect contact privacy. Existing user email
provider quotas/interest notifications remain separate.

Errors:
- 403 PAID_MEMBERSHIP_REQUIRED
- 403 CONTACT_LIMIT_REACHED
- 404 CONTACT_UNAVAILABLE (hidden, self, missing, suspended/unapproved, no consent, etc.)
- 401 INVALID_SESSION
- 409 RETRY_OPERATION (concurrent conflicts)
- 429 MEMBER_RATE_LIMITED (burst defense, not a plan quota)

## Pricing card panel

Display the card's priceInr as “You have to pay”, and the future Pay Now button.
There is no discount, offer validity, or other-plan comparison line. All four
paid cards are returned, ordered by sort_order. The plan description and
benefits remain editable in PostgreSQL, not hard-coded into the frontend.

Jeevana Sangathi price example:
```json
{
  "pricePaise": 299900,
  "priceInr": 2999,
  "currency": "INR",
  "purchaseAvailable": false
}
```
100 paise = 1 rupee. 299900 paise = INR 2999, not INR 299900. Use priceInr for
formatting only; when Batch 11 is implemented the server reads price_paise
from membership_plan_prices and snapshots the actual payable amount and terms.
Never use a client-supplied amount for payment. purchaseAvailable remains false
until verified payment integration.
