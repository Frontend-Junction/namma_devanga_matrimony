# Batch 8 API guide — member profile and browse/search

Base URL: http://localhost:5000/api/v1

All member endpoints require `Authorization: Bearer <accessToken>` from the existing
Batch 7 member sign-in (`POST /auth/login`). Only a current APPROVED, ACTIVE,
contact-verified MEMBER session is accepted. In production, verification
must be real SMTP and SMS, consistent with Batch 5–7. Anonymous users,
administrators, pending or rejected members are not eligible.

For mutation requests send `X-NDM-Client: web` as in Batch 7. JSON mutations
use `Content-Type: application/json`; for multipart use a FormData-generated
boundary (Postman/browser sets the header automatically). Browser requests must
use your existing trusted frontend origin. Responses use the prior
`{success, message, data}` wrapper and existing error format. Image endpoints
return binary responses with correct image/jpeg or image/png MIME and no-store
cache headers.

## Endpoints

| Method | Path (relative to /api/v1) | Purpose |
|---|---|---|
| GET | /members/me/profile | Own editable biodata, labels, contact status, photos, revision |
| GET | /members/me/photos/:photoId | Own protected photo |
| PUT | /members/me/profile | Full biodata and final photo set; resubmit for review |
| GET | /members/profiles?page=1&pageSize=20 | Browse approved candidates |
| POST | /members/search | 15 criteria search, optionally persists criteria |
| GET | /members/profiles/:matrimonyId | Exact ID lookup and safe candidate details |
| GET | /members/profiles/:matrimonyId/photos/:photoId | Candidate's protected photo |
| GET | /members/me/saved-search | Load current member's saved search |
| PUT | /members/me/saved-search | Replace current member's saved criteria |
| DELETE | /members/me/saved-search | Clear current member's saved criteria |

### 1. My Dashboard and View My Profile

GET /members/me/profile

`data` includes:
- matrimonyId (NDM...), approvalStatus, accountStatus, revision (decimal string),
  createdAt, updatedAt, consentAt, consentVersion, reviewedAt, reviewReason.
- contacts: email/mobile verification timestamps and verification modes.
- values: all four sections' form fields in Batch 6 naming, including own
  email, mobile and consent. Master selections are integer IDs, optional fields
  may be null. timeOfBirth is HH:mm or "unknown". Languages are master IDs.
- labels: corresponding master display names.
- photos: photoId (decimal string), position (1–3), isPrimary, mimeType,
  sizeBytes, width, height and protected URL.

Use values to bind the existing biodata form and labels to build the
View My Profile modal / dashboard. Email and mobile can be displayed read-only.
Password, hashes, OTP secrets, refresh tokens and other account data are never
included. Calculate the dashboard completion UI from required fields later in
frontend integration; this API does not return an invented completion score.

### 2. Edit My Profile (full replacement)

PUT /members/me/profile; multipart/form-data.

- Exactly one text form field named `edit`, containing JSON.
- Zero to three separate file fields named `photos` for NEW uploads only.
- Existing photographs use their string IDs from GET /me/profile; do not reupload
  retained files.
- Full form input is required: copy `data.values` from own GET, remove email,
  mobile and consent, update desired fields, and pass as `biodata`. Required
  fields must remain valid; unspecified optional fields are cleared.
- `revision` is the existing string revision, not a numeric JS ID.
- `photoOrder` is the final ordered array. Each element is exactly one of
  `{"photoId":"123"}` for an owned retained photo or `{"uploadIndex":0}` for
  a newly uploaded file in multipart order (zero-based).
- `primaryPhotoIndex` is a zero-based index into photoOrder, not a photo ID.
- Set top-level `consent:true` after confirming the existing declaration.

Example form JSON structure (illustrative; use actual **complete** values, revision,
photo IDs and files from your test account; examples/member-profile-edit.json
has full sample biodata):

```json
{
  "revision": "1",
  "biodata": {},
  "photoOrder": [
    {"photoId": "123"},
    {"uploadIndex": 0}
  ],
  "primaryPhotoIndex": 1,
  "consent": true
}
```

This would keep photo 123, remove any other omitted existing photo, add one new
uploaded photo and mark that new one primary. Keep a minimum of one, maximum
three final photos. To delete a photo, omit its ID. To make primary, change
primaryPhotoIndex. To retain only existing photos, send no files. Reference
every new file exactly once. Existing IDs and creation timestamps are preserved.
JPG/JPEG/PNG only, max 5 MB per upload. Batch 6 signature, MIME, decoding,
dimension and image re-encoding protections are reused; original EXIF/GPS is
removed as before. Photos are stored in the existing PostgreSQL BYTEA table;
Base64 is used only for internal SQL parameter transport, not as exposed JSON.

The API does not accept userId, profileId, matrimonyId, role, account/approval
status, contact details, OTP flags or credentials in the edit request. It
derives the profile from the authenticated actor. Email/mobile or password
changes require a separate verified flow (not included).

On success, data:

```json
{
  "matrimonyId": "NDM00000001",
  "revision": "2",
  "approvalStatus": "PENDING",
  "updatedAt": "2026-12-29T12:00:00.000Z",
  "requiresSignIn": true
}
```

All sections, languages and photos are committed together or rolled back.
The previous approval metadata is cleared for re-review; prior review history
is retained; a revision audit is recorded. All member sessions are revoked
and the refresh cookie is cleared. The profile is hidden from browse until
approved again. Existing Batch 7 review API handles approval and its
notification (if enabled/configured). Member should sign in again only after
approval. A subsequent stale edit may return 401 (session already revoked)
or 409 (revision conflict). A rejected profile needs a separate future recovery
flow or administrative resolution under the existing review rules.

### 3. Browse and search

GET /members/profiles?page=1&pageSize=20: default page 1, size 20; max page 500,
max pageSize 50. Returns approved, eligible adults only, excludes signed-in
member, includes any gender unless selected by criteria. Ordering newest
profile registration first then profile ID. Never returns binary image data in
the list. Empty results are valid.

POST /members/search with JSON (full example in examples/member-search.json):

```json
{
  "criteria": {
    "ageMin": 22,
    "ageMax": 30,
    "heightMin": "4 ft 8 in",
    "heightMax": "6 ft 0 in",
    "gender": "Female (Bride)",
    "caste": "Devanga",
    "motherTongue": "Kannada",
    "nativeState": "Karnataka",
    "nativeDistrict": "Bengaluru Urban"
  },
  "page": 1,
  "pageSize": 20,
  "save": true
}
```

The 15 logical criteria match the earlier By Criteria frontend design:

| No. | Field | Request key(s) | Data source |
|---|---|---|---|
| 1 | Age range | ageMin, ageMax | ageOptions numeric_value / years (integer 18–120) |
| 2 | Height range | heightMin, heightMax | heightOptions ID or exact label, DB numeric_value in inches |
| 3 | Profile created by | profileFor | profileCreators |
| 4 | Gender | gender | genders |
| 5 | Caste | caste | community castes |
| 6 | Sub-community | subCommunity | member_profiles.sub_community free text |
| 7 | Marital status | maritalStatus | maritalStatuses |
| 8 | Mother tongue | motherTongue | languages |
| 9 | Nakshatra | nakshatra | nakshatras |
| 10 | Education | education | qualifications |
| 11 | Course | course | courses (parent education required) |
| 12 | Employment status | employmentStatus | employmentStatuses |
| 13 | Annual income | annualIncome | incomeRanges |
| 14 | Native state / UT | nativeState | states |
| 15 | Native district | nativeDistrict | districts (parent nativeState required) |

Master values other than ages accept integer ID (recommended) or exact active
option label. A numeric string for a master is treated as a label, not as
an ID; when using select controls convert IDs to numbers. For age send actual
years from the master numeric value. All dropdown values use existing Batch 4
master APIs; no replacement data or caste lists in this patch. Course and
district lookups validate parent membership. All chosen filters are ANDed.
Blank or omitted criteria are ignored. Min/max inclusive in completed years or
inches, respectively. Unspecified range ends are open within permitted adult
ages. Free-text Other heights cannot be compared numerically and will not
match a height-range search. Sub-community is matched as a case-insensitive
literal substring (not the separate Bedagu horoscope field). Other master
options may be filtered by corresponding <key>Other exact case-insensitive
trimmed text when that master option supports it. Omit Other text to allow any
custom entry for that option. Unsupported keys are rejected.

Search result data: page, pageSize, total, profiles, criteria (canonicalized
selection), savedSearch (saved criteria and updatedAt, or null if save:false).

Each summary contains matrimonyId, fullName, age, height/heightInches,
gender, profileFor, caste, subCommunity, maritalStatus, motherTongue, nakshatra,
education, course, employmentStatus, annualIncome, occupation, currentCity,
nativeState, nativeDistrict, primaryPhoto {photoId,url} or null.

### 4. Search by Matrimony ID and candidate photo

GET /members/profiles/NDM00000001 with exact real ID. Case-insensitive NDM
prefix is accepted and normalized. Own profile uses /me/profile instead.
No partial name or ID enumeration endpoint. Unknown, unapproved, blocked
or own ID returns 404 on this candidate endpoint.

Returns summary fields plus aboutMe, gotra, bedagu, kuladevaru, rashi,
kujaDosham, eatingHabits, smokingHabits, drinkingHabits, familyType, siblings,
languages and ordered photos. Private structured contact details, exact
date/time of birth, family names, employer, internal account IDs and
credential fields are not exposed on candidate endpoints. User-authored
free text can contain personal information: moderate it during the existing
admin review process.

Photos must be fetched with a Bearer token (e.g. later in React, fetch the
relative API URL prefixed with backend origin, get a Blob, display a temporary
object URL and revoke it on cleanup). A normal img src cannot supply the
authorization header. Never put JWTs in query strings. A candidate photo
must belong to the specified eligible candidate and the viewer cannot use this
endpoint for their own photo. IDs that are missing or no longer eligible
return 404; old sessions are rejected. These are access controls, not a
guarantee against screenshots or copying by another permitted member.

### 5. Saved search in the By Criteria tab

GET /members/me/saved-search after sign in or when opening Browse Profiles.
Default `data: {"criteria":{},"updatedAt":null}`.

The POST /members/search request automatically persists the successfully
resolved criteria by default (`save:true`). Set save:false to search without
overwriting the previous preference. To persist without running search,
PUT /members/me/saved-search:

```json
{"criteria":{"ageMin":22,"ageMax":29,"motherTongue":"Kannada"}}
```

The DB stores canonical master IDs; age remains years. The response uses
`data: {criteria, updatedAt}`. Only a single row per authenticated user,
no separate saved-search tabs/list. On login, frontend will rehydrate those
values through the GET route, not from localStorage. Reset with
DELETE /members/me/saved-search (header X-NDM-Client:web).

If a previously saved master option is deactivated later, frontend should
clear that option and ask the user to select from currently active choices.
Updating the saved search validates all selected active options. Saved
searches are independent of the partner preferences used for future Matches.

### 6. Database changes

Database namma_matrimony / schema namma_devanga_matrimony:
- Existing member_profiles gains revision (bigint, starts at 1).
- member_saved_searches: user_id PK/FK -> users, criteria JSONB,
  created_at, updated_at.
- member_profile_edit_history: edit_id identity PK, profile_id FK -> profiles,
  edited_by_user_id FK -> users, previous_revision, new_revision,
  previous_approval_status, new_approval_status, submitted_at.
- New native-location and education/course indexes.
- Owner function submit_member_profile_edit requires live session, derives
  ownership, locks affected records, validates revision and photo references,
  applies a static editable-column list, audit, returns to review, revokes
  sessions. No direct approval/profile/photo-delete permissions added to
  the application role. Existing photo-set DB constraints continue to apply.

### 7. Errors and limits

400 for invalid fields, photo manifests, unsupported range/option, etc.
(Same Batch 6 validation error codes may be reused.) 401 for no/currently
invalid session, 403 for wrong role or untrusted mutation, 404 for missing
or unavailable profile/photo, 409 for revision or concurrent update conflict,
413 oversized upload, 415 unsupported content type, 429 rate limited, 503
temporarily busy profile-edit handler.

Rate limits reuse existing DB-backed fixed-window counter keyed per user:
search/browse 40/minute; read 180/minute; photos 180/minute; saved-search
mutations 40/minute; edits 10/hour. At most two photo-edit requests being
handled concurrently per Node process. Run existing rate-limit cleanup and
normal deployment request-size/time controls. No new service, environment
variables or real delivery/payment invocation is introduced by Batch 8 itself.
