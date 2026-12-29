# Batch 4: DB-backed dropdown master data

This batch depends on the successful Batch 3 database and role setup. There are no
new npm dependencies, .env changes or modifications to the frontend in this package.
The master API is ready for the frontend integration step; the existing React UI
will continue using its old options until it is connected to these endpoints.

## Installation order
Merge backend/ in this archive into the existing project root. Only
src/routes/index.js replaces a previous file (Batch 2). If you customized that
file, merge the mastersRoutes import and router.use("/masters", mastersRoutes)
rather than overwriting other routes.

In pgAdmin, open a Query Tool connected to namma_matrimony as postgres/admin.
Run these files one at a time in this order:
1. database/migrations/shared/001_create_master_tables.sql
2. database/migrations/devanga/001_create_community_masters.sql
3. database/seeds/shared/001_seed_master_data.sql
4. database/seeds/devanga/001_seed_castes.sql
5. database/verification/001_verify_masters.sql

The migrations run once and are transactional. If a table already exists, stop
and inspect it; do not drop existing tables. Seeds can be rerun without replacing
existing rows or reactivating disabled choices. Run individual result-producing
statements of the verification file to view each grid. Initial count checks should
be PASS, all missing-Other queries return zero rows, all permission checks show
true for SELECT and false for INSERT/UPDATE/DELETE. The permission grants for
shared tables are inherited from Batch 3 default privileges, since the migrations
run as namma_shared_owner. The caste table gets its explicit SELECT grant.

## Initial data
25 tables, 1,330 initial records: 24 shared tables and one tenant caste table.
The states table contains 28 states, 8 UTs and Other. Districts include 792
geographic entries from the previously supplied frontend indiaDistricts.js
development snapshot and 37 parent-specific Other rows (829 total). The list is
not an independently verified current government district register. Reconcile it
with https://lgdirectory.gov.in/ or the official LGD data catalog before production.
There are 8 qualification options and 74 course options (66 regular, 8 Other).
Other is a custom-text option where requiresOther is true.
Sub-community, occupation, gotra, Bedagu, city and other free text remain free text
rather than inventing dropdown values. No country dropdown is introduced.
Photo & submit has no master dropdown: photo restrictions, passwords and consent
will be enforced by the relevant registration/authentication modules.

## Start and test
From backend:
- node --test tests/masters.test.mjs
- npm run dev
- Open http://localhost:5000/api/v1/masters
- Open http://localhost:5000/api/v1/masters/options/castes
- Open http://localhost:5000/api/v1/masters/options/states
- Find the actual ID of Karnataka, then open
  http://localhost:5000/api/v1/masters/states/ID/districts
- Find the actual ID of Bachelor's degree at
  http://localhost:5000/api/v1/masters/options/qualifications
  and open http://localhost:5000/api/v1/masters/qualifications/ID/courses

The bulk endpoint returns all independent master groups in one request. The
single-group API returns an array. Dependent endpoints return a parent ID and
options array. No member data is returned. All options come from database rows
with is_active = true; inactive parent choices cannot be requested. IDs are local
to their specific table and should not be hardcoded. All APIs are read-only.

## React binding contract (future integration)
Use the standard API response envelope { success, message, data }.
Every option has { id, code, label, value, sortOrder, requiresOther }.
Optional fields: numericValue (age/count/inches), kind (state/UT/other).
Keep current string UI values by selecting option.value if needed during transition;
use option.id as the eventual FK in the member data API. Use code OTHER and
requiresOther to show the appropriate custom entry (Other gender is not a custom
text field in the current UI).

GET /api/v1/masters returns these keys:
- Personal: profileCreators, genders, castes, maritalStatuses, heightOptions,
  weightUnits, physicalStatuses, languages, nakshatras, rashis, kujaDoshamOptions,
  eatingHabits, smokingHabits, drinkingHabits, states.
- Education: qualifications, employmentStatuses, employmentSectors, incomeRanges.
  Dependent courses: GET /api/v1/masters/qualifications/:qualificationId/courses.
- Family: familyTypes, siblingCounts, marriedSiblingCounts.
  Filter marriedSiblingCounts by numericValue <= the selected/entered total.
  The standard sibling dropdown contains 0..10 and Other (custom 11..99).
- Partner / browse: reuse ageOptions, heightOptions (exclude Other for height
  ranges), languages, castes, etc. Filter max numeric options >= the selected min.
  For preferences, empty selection means Any; do not store it as a master ID.
- Districts: GET /api/v1/masters/states/:stateId/districts.

When a parent selection changes, clear the child selection and its Other text.
If a fetch fails, show a retryable error; never fall back to hardcoded options.
Native date/time, blanks/Any placeholders, file selection and checkboxes are not
reference-data options. Do not infer partner behavior from master values alone;
server-side biodata validation is a separate upcoming step.

## Changing options
Use the appropriate owner/migration administrator, never the application login.
Preserve code and ID for an existing option; prefer is_active=false over deletion
once profiles reference it. Add explicit Other children when introducing a new
state/qualification. Run new SQL migrations when changing seed data. A later
community gets its own caste table and backend role; it may reuse shared tables.
