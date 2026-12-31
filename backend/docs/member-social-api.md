# Batch 9 API documentation

Base URL: `http://localhost:5000/api/v1/members`

All requests require the existing Batch 7 approved member access token:
`Authorization: Bearer <accessToken>`. Mutation requests require
`X-NDM-Client: web`. POST and PATCH also require application/json.
GETs and favorite PUT/DELETE have no body. Previous success/error envelope
remains: {success,message,data} and existing AppError response.

| Method | Relative path | Purpose |
|---|---|---|
| GET | /matches?page=1&pageSize=20 | Partner preference matches |
| GET | /favorites?page=1&pageSize=20 | My favorites |
| PUT | /favorites/:matrimonyId | Add favorite (idempotent) |
| DELETE | /favorites/:matrimonyId | Remove favorite (idempotent) |
| GET | /relationships?ids=NDM00000001,NDM00000002 | Favorite/interest status for displayed cards |
| GET | /interests/sent?page=1&pageSize=20&status=ALL | Sent interests |
| GET | /interests/received?page=1&pageSize=20&status=ALL | Received interests |
| POST | /interests | Send interest to existing eligible profile |
| PATCH | /interests/:interestId | Accept, reject, or withdraw |

Page default 1, max 500; pageSize default 20, max 50. ID values are string
Matrimony IDs (NDM...) and interest IDs are decimal strings for safe bigint
transport. All responses are scoped to the authenticated member. No client
supplied sender ID, owner ID, recipient email or status override is accepted.

## Matches

GET /matches. No request criteria beyond paging. The API reads
member_partner_preferences for the logged-in member and uses the same
eligible profile filters as Batch 8. Candidates must be approved, active,
contact-verified adults; in production proofs must be real SMTP/SMS.
Own profile excluded. Partner preferences are distinct from saved search.

| Preference | Filter |
|---|---|
| Age min / max | Inclusive completed years in India |
| Height min / max | Inclusive database inches; free-text Other height is not comparable |
| Qualification, caste, marital status, mother tongue | Exact DB master ID, matching Other text when stored |
| Employment status, sector, annual income | Exact DB master ID and Other text, as applicable |
| Native state, native district | Exact DB master ID and Other text, as applicable |
| Eating, smoking, drinking habits | Exact DB master ID |
| Sub-community | Case-insensitive literal substring |
| Partner education (text) | Case-insensitive literal substring of qualification/course |
| Preferred location (text) | Case-insensitive literal substring of city, work location or native state/district |
| Partner occupation (text) | Case-insensitive literal substring of candidate occupation |
| Partner expectations | Description only; not algorithmically scored |

All populated constraints are ANDed. Male/Groom defaults to Female/Bride;
Female/Bride defaults to Male/Groom using stored DB gender codes.
Other has no default gender restriction. With no preferences, return
eligible members respecting that default. If no matches, return empty
rather than secretly relaxing preferences. Use existing edit-profile API
to update preferences. No mutual match score, AI ranking or hardcoded
caste dropdown values. Existing inactive selections are still historical
values and match their stored IDs until the member edits preferences.

data shape:
```json
{
 "page":1, "pageSize":20, "total":1,
 "appliedPreferenceFields":["ageMin","ageMax","caste"],
 "genderDefault":"FEMALE_BRIDE",
 "profiles":[
   {
     "matrimonyId":"NDM00000002","fullName":"Fictional Member",
     "age":26,"height":"5 ft 4 in","caste":"Devanga",
     "primaryPhoto":{"photoId":"12","url":"/api/v1/members/profiles/NDM00000002/photos/12"},
     "isFavorite":false,"interest":null
   }
 ]
}
```

Summary also includes the remaining Batch 8 public summary fields.
Interest when present: {interestId,status,direction:"SENT"|"RECEIVED"}.
Ordering latest registrations first. Full candidate info and photo binary
remain on the existing Batch 8 protected routes. Never put bearer tokens
into image query strings.

## Favorites

PUT /favorites/NDM00000002 (no body) adds the target. Response data:
```json
{"matrimonyId":"NDM00000002","isFavorite":true,"changed":true}
```
Repeated PUT returns changed:false. DELETE returns isFavorite:false;
repeated DELETE returns changed:false. A hidden or nonexistent candidate
cannot be added; a previously saved hidden candidate can be removed.
No self-favorite, no notification.

GET /favorites data: {page,pageSize,total,favorites:[...]}.
Each item: matrimonyId, favoritedAt, available, profile, isFavorite, interest.
profile is the Batch 8 public summary when available, otherwise null.
Existing relationships survive profile edits and reapproval; no unapproved
or suspended candidate details are returned. Favorite list can show a
placeholder with only the originally saved ID and remove action.
Results ordered newest favorite first.

## Interests

POST /interests (JSON):

```json
{"matrimonyId":"NDM00000002"}
```

201 on first real send; idempotent 200 when same sender repeats an existing
PENDING request. Response data includes interestId, status, createdAt,
updatedAt, changed, notificationQueued. It never returns recipient email.

One relationship per unordered pair. Reverse send while an incoming
interest exists returns 409; use the received-interest Accept action.
Accepting, rejecting or withdrawing is terminal in Batch 9. No resending
after rejection or withdrawal; no reverse duplicate. A conflict returns
409; UI should reload current status rather than retrying blindly.

PATCH /interests/123 (JSON):

```json
{"action":"ACCEPT"}
```

| Current status | Actor | Action | New status | Notification |
|---|---|---|---|---|
| PENDING | Recipient | ACCEPT | ACCEPTED | To sender |
| PENDING | Recipient | REJECT | REJECTED | None |
| PENDING | Sender | WITHDRAW | WITHDRAWN | None |

Same terminal action by the authorized participant is idempotent; no new
notification. Nonparticipants get 404; wrong participant action gets 403;
different terminal action gets 409. Accept only when both profiles are
currently eligible; rejection/withdrawal can close an existing pending
interest even if counterparty is now hidden. No accept/reject by sender
and no withdraw by receiver. Accepted interests do not release mobile or
email contact data. No chat or contact exchange is added here.

GET /interests/sent or /interests/received, optionally status ALL (default),
PENDING, ACCEPTED, REJECTED or WITHDRAWN. Data: page, pageSize, total,
direction, status, interests. Each item has interestId, matrimonyId,
direction,status,createdAt,updatedAt,respondedAt,withdrawnAt,available,
profile,isFavorite,canAccept,canReject,canWithdraw. Hidden profile null;
use flags for actions, with the server still enforcing authorization.
Order newest interest first. Dashboard badge counts can use total with
status=PENDING and pageSize=1.

## Existing Browse Profiles buttons

Without altering the existing Batch 8 browse and search response formats,
GET /relationships?ids=NDM00000001,NDM00000002 (max 50 comma-separated IDs)
returns {relationships:[{matrimonyId,isFavorite,interest}]} for available
candidates only. Use one call for each displayed browse page instead of an
N+1 per-card call. Matches already includes the flags; favorites and
interests have their own relationship information. After a mutation refresh
the relevant list or update state from returned values, then re-fetch if
the API says conflict.

## Notifications and limits

The original Batch 5 event template functions are reused. On a new send,
enqueue INTEREST_RECEIVED with stable key interest:<id>:received to the
recipient. First acceptance queues INTEREST_ACCEPTED with stable key
interest:<id>:accepted to the sender. Database operation and queue insert
commit together. No synchronous email provider calls from request handlers.
Existing event/recipient unique constraint prevents repeat delivery queue
entries for retries. Migration removes the old per-recipient-per-day unique
index, worker no longer skips older-day interest events, and every event is
independent. Quota deferrals can cause a delay; an older event may describe
an interest that has since been resolved, so the live list is authoritative.
No notifications for reject/withdraw/favorite and no SMS.

Rate limits: matches 40/min; favorites/interests/bulk relationship reads
share 90/min; favorite writes 40/min; response writes 40/min; send attempts
20 per fixed UTC day (including duplicate attempts). These are abuse-control
limits, not payment limits. Actual plan entitlements are future work.
HTTP 400 validation or self-interaction; 401 invalid session; 403 wrong
role/untrusted mutation/wrong participant action; 404 unavailable profile or
interest not accessible; 409 existing/terminal interest or retry concurrent
change; 415 wrong content type; 429 rate limit.

## Database

Both tables in namma_devanga_matrimony inside namma_matrimony:
- member_favorites(owner_profile_id,favorite_profile_id,created_at), composite
  PK and foreign keys to member_profiles.
- member_interests(interest_id,sender_profile_id,recipient_profile_id,status,
  created_at,updated_at,responded_at,withdrawn_at). Unordered pair unique index,
  status/check constraints, sent/received indexes.
- Matches is calculated on demand from existing member_partner_preferences;
  no match-result table or duplicate saved criteria.
- Guarded DB write functions independently verify the live member session
  and lock state. No application-role direct insert/update/delete grants for
  the two new tables. Server reads use actor scope and approved-only
  projection. DB concurrency conflicts are safely mapped to 409 for refresh.
- Existing queue rows and old provider credentials unchanged.

## Future live validation (two or three fictional accounts)

Only in isolated development, after Batch 9 verification:
1. Register and admin-approve fictional A/B/C using previous batches.
2. Sign in A, edit partner preferences if necessary and reapprove A. GET
   matches and compare results to actual stored partner preferences.
3. PUT B favorite twice, then DELETE twice; changed should be true then false.
4. A sends B interest; duplicate A send returns PENDING unchanged.
   B sees one pending received, A one pending sent. Reverse B send is 409.
5. As B accept; repeated acceptance produces no second queue event. A
   sees accepted. C cannot modify that interest ID (404).
6. Have C send B a distinct interest on the same day; queue should contain a
   separate INTEREST_RECEIVED event for B. Test reject or withdraw on a second
   pending pair and confirm no extra notification. Verify original events
   unchanged. Note terminal rows cannot be reused; use additional fictional
   profiles or disposable development DB for other scenarios.
7. In console mode run the worker once; check verification query aggregates for
   SIMULATED. No real SMS/email required.
8. Edit B biodata and return it to pending; A's prior relationship card becomes
   unavailable with null profile, candidate browse/detail excludes B; reapprove
   B and sign in again. Earlier favorites/interests persist.
