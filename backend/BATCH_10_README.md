# Final Batch 10 — Namma Devanga Matrimony (backend only)

## Business rules

Four published paid cards (the hidden FREE record is not a fifth card):

| Plan code | Display name | Validity | Price (INR) | Distinct contact unlocks | Relationship manager |
|---|---|---|---:|---:|---|
| THREE_MONTHS | Sangama Gold | 3 calendar months | 899 | 50 | No |
| SIX_MONTHS | Bandhana Plus | 6 calendar months | 1499 | 100 | No |
| ONE_YEAR | Anubandha Premium | 12 calendar months | 1999 | 200 | Yes |
| UNTIL_MARRIED | Jeevana Sangathi | Until marriage or membership closure | 2999 | 350 | Yes |

No plan-based limits on browsing, full profile detail or interests for any member,
including Free. Short-window security request limits still apply. The previous
20-send-per-day anti-abuse limit is replaced by 20 attempts/minute; email
notifications remain separate and subject to the existing global provider quotas.
These are NOT email message sending credits. One contact credit unlocks the
verified phone number AND email of one eligible, consenting target. The quota is
the **total per subscription**, not per day or month. Reopening the same contact
in the same active subscription costs zero extra credits, even at quota exhaustion.
Expiry/cancellation or withdrawn sharing prevents further access, including
previous unlocks. A newly purchased term starts its own allowance, with no transfer
of old credits. No refund/top-up/reset on hiding a profile or changing contact data.

Free has zero contact credits; the member's own details remain available.
A member must explicitly enable contact sharing in the UI before another paid
member can access their contacts. Default false, including previous members,
because public-profile consent did not specifically authorize contact disclosure.
This is a privacy decision; frontend will use the new contact-sharing API.
Do not expose raw contacts in browse/search/matches/favorites/details.
Do not access payment, contact lookup, or account data using unauthenticated APIs.

## Install or upgrade
1. Stop the backend and notification workers. Back up DB and backend.
2. Extract ZIP and merge backend/ into the existing Windows backend folder.
   Replace the auth cookie/routes, member repository/service/routes, social
   service/routes, prior membership files, revised test, SQL and documentation.
   If independently customized, merge carefully; member.service and social.service
   intentionally restore Batch 9 behavior, removing the old quota guard/error mapping.
   Do not delete other files. No npm install or .env change.
3. pgAdmin: connect to namma_matrimony as postgres/DBA, not the restricted app.
   Execute the entire **revised** database/migrations/devanga/
   010_membership_plans_and_entitlements.sql.
   - Batch 9 only? Run this file directly; don't run the old 010.
   - Original Batch 10 already applied? Run this same revised file once.
     The script archives the previous catalog, empty subscription table and
     daily-view table under legacy_*_010 names; restores Batch 9 interest function;
     replaces the old plan schema, and never creates new daily-profile ledger rows.
   - If an old subscription exists, script deliberately rolls back and stops:
     purchased entitlements must not be altered. Ask for an explicit data migration.
   - This complete fresh-install ZIP consolidates all pricing setup into 010.
     No 010a or manual price update is needed. Do not run older 010/010a files.
   - If a prior contact-unlock Batch 10 version already exists, do not apply this
     fresh-install migration; ask for an incremental migration to preserve data.
   - On failure, capture first error, rollback if necessary. No dropping existing
     profiles, users, photos, social records or notification queues.
   - If upgrading, never run the old daily profile view cleanup script. It is obsolete.
4. Execute database/verification/010_verify_membership_plans_and_entitlements.sql.
   Expect all boolean checks true immediately after migration; four paid cards,
   one hidden free plan. Confirm 899/1499/1999/2999 and 50/100/200/350.
5. In backend terminal:
   npm run db:check
   node --test tests/member-membership.test.mjs
   npm run dev

## Configuration
All plan display name, price, validity type/months, contact quota, relationship
manager flag, descriptions, badge text, publication and card order
are editable in membership_plans. See database/examples/010_configure_membership_plans.sql.
No hard-coded card values in React. Stable internal plan codes are identifiers;
do not casually rename them. Free is an implicit, hidden fallback with zero
contact credits; it doesn't require individual subscription rows.
All four prices are configured. Prices are paise to avoid floating-point
payment errors. 299900 paise = INR 2999 (100 paise = 1 rupee).
The membership_plan_prices view provides payable_inr as a readable rupee amount. The API has
both paise and INR fields. Use paise for actual payment processing.
No regular price, discount, offer expiry, or external comparison fields are
included. The effective-price view provides payable_inr for direct INR display
in pgAdmin. Batch 11 must use membership_plan_prices for the authoritative
server-side amount, lock/check plan at order creation and snapshot purchased terms.

Description JSON holds editable plain-text intro and highlights. API generates
descriptionHtml with only fixed p/ul/li tags and escapes every text value.
Prefer React rendering JSON using ordinary text nodes, never raw arbitrary
database HTML. If using dangerouslySetInnerHTML, use only generated
descriptionHtml (and defense-in-depth sanitization at the frontend). Canonical
benefit strings derive from actual limits and manager flag, not editable HTML.

No external price comparison columns or API fields are present in the fresh
catalog. The card payment section is You have to pay and Pay Now, without
discounts, competing references or offer dates. Pay Now is not enabled
until real payment integration.

## Contact accounting
member_contact_unlocks records distinct subscription/target IDs, not duplicate
contact data. Indexed by subscription; each unlock takes a transaction lock on the
actor and active subscription, checks target eligibility and consent and inserts
only if new and credits remain. Repeat access checks consent and active term.
A privacy or quota failure rolls back. The response returns used, limit, remaining
after the successful action. Normal profile views no longer write ledger records.
Contact data is never included in new plan/history APIs. Own profile and admin
access continue as before. The protected membership endpoint spends credit only
on explicit POST (not on profile visit, prefetch or thumbnail requests).
See docs/membership-api.md.

## Payments and sessions
No new activation/checkout/cancellation/payment webhook endpoint in Batch 10.
Only future trusted gateway verification will create a subscription using
snapshots of the terms sold, even if catalog values later change. The
UNTIL_MARRIED plan has NULL expiry and requires a trusted future closure
workflow on marriage/cancellation. Fixed terms use calendar month arithmetic
in Asia/Kolkata. Relationship manager is an entitlement flag, not an assignment
or staffed support system yet. Implement assignment/closure before offering
those benefits for sale. No actual paid account is created here.
Member browser-session cookies from earlier Batch 10 remain; absolute server
session TTL, admin cookie, token rotation and explicit logout remain in place.
Browsers may restore session cookies; close is not a guaranteed server event.
Use in-memory JWT and credentials-included coordinated refresh on UI startup.

Photos remain PostgreSQL BYTEA. Previous data and API auth/approval/rate limits
are preserved apart from the specific quota changes above.
Automated tests use mocked database operations and static SQL checks, not a
live PostgreSQL server. Run migration/verification in pgAdmin. Actual provider,
browser, concurrency and scale tests are still needed before production.
