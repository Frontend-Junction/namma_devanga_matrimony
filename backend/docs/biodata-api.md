# Biodata registration API (Batch 6)

Base: http://localhost:5000/api/v1

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /otp/session | Start one registration session |
| POST | /otp/send | Send email or mobile OTP |
| POST | /otp/verify | Verify six-digit OTP |
| GET | /otp/session | Get session verification status |
| POST | /biodata/register | Submit a verified profile |

OTP send body: {"channel":"email","destination":"test@example.test"} (or mobile).
OTP verify body: {"channel":"email","otp":"123456"} (or mobile).
Pass Authorization: Bearer REGISTRATION_TOKEN to every OTP route except the
initial session creation, and to the registration request.

## Multipart contract

Content-Type: multipart/form-data (let browser FormData/fetch add the boundary).
Exactly one text field biodata, containing a JSON object, and repeated binary
file fields photos (minimum one, maximum three).

Example frontend service call for later React integration (not copied into UI):

```js
const form = new FormData();
form.append("biodata", JSON.stringify({
  ...allowedBiodataFields,
  password,
  confirmPassword,
  consent: true, // set ONLY after required declaration was actually accepted
  primaryPhotoIndex: selectedPrimaryIndex,
}));
for (const file of selectedPhotos) form.append("photos", file);

const response = await fetch("/api/v1/biodata/register", {
  method: "POST",
  headers: { Authorization: `Bearer ${registrationToken}` },
  body: form,
});
const result = await response.json();
```

Use the actual backend URL (or Vite proxy). Do not set Content-Type manually.
The primary index is zero-based; omitted means first uploaded image. The backend
stores position 1–3. For deletion/primary choice BEFORE submitting, UI can modify
its file array and primary index; editing persisted photos is a future API.
Do not put the token, password or photos into URL/query parameters or logs.
Do not persist passwords/OTP codes in browser localStorage or Redux persistence.

## Master selections

GET /masters returns independent groups. Use the real option id (JSON number)
for dropdowns. Exact active label strings are accepted to support the earlier
React form; numeric strings denote LABELS (e.g. "24" age or "0" siblings), NOT
IDs. Convert HTML select IDs stored as strings with Number(value) before JSON.
Not a master ID: "Any" is not accepted; optional preferences use blank/null.
For districts and courses, the API verifies the selected option belongs to the
selected state or qualification. Use the existing dependent master APIs:
GET /masters/states/:stateId/districts
GET /masters/qualifications/:qualificationId/courses
Other selections require the appropriate "fieldOther" text if the database
requires it. Non-Other selections ignore stale Other text. No hardcoded
dropdown value lists are used for backend validation.

## All accepted JSON fields

Required fields: profileFor, fullName, dateOfBirth (YYYY-MM-DD, 18–120 years),
timeOfBirth (HH:mm or "unknown"), placeOfBirth, gender, caste, subCommunity,
maritalStatus, height, physicalStatus, motherTongue, nativeState, nativeDistrict,
currentCity, mobile, email, aboutMe (50–1500 characters), education,
employmentStatus, password, confirmPassword, consent (boolean true).
Occupation is required for employed/self-employed selections. If weight is
given, weightUnit is required. All remaining fields are optional.

| Personal dropdown key | Existing master group |
|---|---|
| profileFor | profileCreators |
| gender | genders |
| caste | castes |
| maritalStatus | maritalStatuses |
| height | heightOptions |
| weightUnit | weightUnits |
| physicalStatus | physicalStatuses |
| motherTongue, languages (array) | languages |
| rashi | rashis |
| nakshatra | nakshatras |
| kujaDosham | kujaDoshamOptions |
| eatingHabits | eatingHabits |
| smokingHabits | smokingHabits |
| drinkingHabits | drinkingHabits |
| nativeState | states |
| nativeDistrict | districts for nativeState |

Personal text/date/number fields: fullName, dateOfBirth, timeOfBirth,
placeOfBirth, subCommunity, weight, gotra, bedagu, kuladevaru, currentCity,
mobile, email, aboutMe.

Education dropdowns: education (qualifications), course (courses for education),
employmentStatus (employmentStatuses), employmentSector (employmentSectors),
annualIncome (incomeRanges). Text: institution, occupation, employer, workLocation,
citizenship (optional text).

Family dropdowns: familyType (familyTypes), brothersCount and sistersCount
(siblingCounts), marriedBrothersCount and marriedSistersCount
(marriedSiblingCounts). Married count cannot exceed the corresponding total.
For total siblings selecting Other, specify a number 11–99 in corresponding
Other text. Text: fatherName, fatherOccupation, motherName, motherOccupation,
familyLocation, nativeVillage, siblings (legacy notes), familyAbout.

Partner dropdowns (all optional):
- partnerAgeMin, partnerAgeMax — ageOptions
- partnerHeightMin, partnerHeightMax — heightOptions, specific heights only
- partnerQualification — qualifications
- partnerCaste — castes
- partnerMaritalStatus — maritalStatuses
- partnerMotherTongue — languages
- partnerEmploymentStatus — employmentStatuses
- partnerEmploymentSector — employmentSectors
- partnerAnnualIncome — incomeRanges
- partnerNativeState — states
- partnerNativeDistrict — districts for partnerNativeState
- partnerEatingHabits, partnerSmokingHabits, partnerDrinkingHabits — corresponding master groups
Partner text: partnerEducation (legacy notes), partnerLocation, partnerSubCommunity,
partnerExpectations, partnerOccupation. For each dropdown choose blank to indicate
no restriction; range min/max validated using DB numeric values.

Allowed Other fields: profileForOther, casteOther, maritalStatusOther, heightOther,
weightUnitOther, motherTongueOther, languagesOther, rashiOther, nakshatraOther,
nativeStateOther, nativeDistrictOther, educationOther, courseOther,
employmentStatusOther, employmentSectorOther, annualIncomeOther, familyTypeOther,
brothersCountOther, sistersCountOther, partnerQualificationOther, partnerCasteOther,
partnerMaritalStatusOther, partnerMotherTongueOther, partnerEmploymentStatusOther,
partnerEmploymentSectorOther, partnerAnnualIncomeOther, partnerNativeStateOther,
partnerNativeDistrictOther.

Photo/consent/password fields: primaryPhotoIndex, consent, password,
confirmPassword. Never send derived age, verification flags, approvalStatus, role,
passwordHash, userId or Matrimony ID. Unknown keys are rejected. See the example
JSON file and src/modules/biodata/biodata.fields.js for precise lengths and
field mappings. Additional UI fields must be intentionally mapped before integration.

## Successful response: HTTP 201

```json
{
  "success": true,
  "message": "Biodata submitted successfully. Your profile is pending administrator review.",
  "data": {
    "matrimonyId": "NDM00000001",
    "approvalStatus": "PENDING",
    "submittedAt": "2026-12-29T10:00:00.000Z"
  }
}
```

Actual ID/time vary. No account credentials or photos are returned.
After a confirmed HTTP 201 the UI can say:
"Biodata submitted successfully. Your profile is pending administrator review.
You will be notified when your profile is approved."
The notification policy is Batch 5 foundation; actual admin workflow is later.

| HTTP | Error code / behavior |
|---|---|
| 400 | BIODATA_VALIDATION_ERROR: field name in message; INVALID_UPLOAD; CONTACT_VERIFICATION_REQUIRED; REAL_VERIFICATION_REQUIRED |
| 401 | REGISTRATION_TOKEN_REQUIRED or INVALID_REGISTRATION_SESSION; obtain a valid session |
| 409 | ACCOUNT_ALREADY_EXISTS or REGISTRATION_PROOF_UNAVAILABLE |
| 413 | INVALID_UPLOAD or PAYLOAD_TOO_LARGE |
| 415 | UNSUPPORTED_MEDIA_TYPE |
| 429 | RATE_LIMITED |
| 503 | REGISTRATION_BUSY; retry later |
| 500 | unexpected server/database failure without internal details |

Failure does not consume a successful registration proof unless another successful
request already did so. Do not blindly retry a request if the network failed after
commit: the account may already have been created. Handle conflict/replay responses.

## Database overview

All tables are under namma_devanga_matrimony schema in namma_matrimony.
users and registration_sessions already exist (Batch 5).

- users (1) → member_profiles (0 or 1)
- member_profiles (1) → member_education (1)
- member_profiles (1) → member_family (1)
- member_profiles (1) → member_partner_preferences (1)
- member_profiles (1) → member_profile_languages (0–many)
- member_profiles (1) → member_profile_photos (1–3; exactly one primary)

Shared master foreign keys use shared schema, except castes which belongs to
this community schema. Age and height preference order and dependent choices are
validated by the API, and numeric values can be joined from master tables for
future search. Approval remains separate from account status. The DB enforces
photo cardinality through slots, a partial unique index and deferred triggers;
future edit endpoints must serialize photo changes by locking the parent profile.
