-- Execute as administrator, connected to namma_matrimony.
-- Run each result-producing statement separately in pgAdmin.
-- Counts compare against the INITIAL seed; later administrator edits may change them.
WITH counts(table_name, actual, expected) AS (
SELECT 'shared.profile_created_by', count(*), 8 FROM shared.profile_created_by
UNION ALL
SELECT 'shared.genders', count(*), 3 FROM shared.genders
UNION ALL
SELECT 'shared.marital_statuses', count(*), 5 FROM shared.marital_statuses
UNION ALL
SELECT 'shared.physical_statuses', count(*), 3 FROM shared.physical_statuses
UNION ALL
SELECT 'shared.languages', count(*), 20 FROM shared.languages
UNION ALL
SELECT 'shared.rashis', count(*), 14 FROM shared.rashis
UNION ALL
SELECT 'shared.nakshatras', count(*), 29 FROM shared.nakshatras
UNION ALL
SELECT 'shared.kuja_dosham_options', count(*), 3 FROM shared.kuja_dosham_options
UNION ALL
SELECT 'shared.eating_habits', count(*), 4 FROM shared.eating_habits
UNION ALL
SELECT 'shared.smoking_habits', count(*), 3 FROM shared.smoking_habits
UNION ALL
SELECT 'shared.drinking_habits', count(*), 3 FROM shared.drinking_habits
UNION ALL
SELECT 'shared.weight_units', count(*), 3 FROM shared.weight_units
UNION ALL
SELECT 'shared.employment_statuses', count(*), 6 FROM shared.employment_statuses
UNION ALL
SELECT 'shared.employment_sectors', count(*), 9 FROM shared.employment_sectors
UNION ALL
SELECT 'shared.income_ranges', count(*), 8 FROM shared.income_ranges
UNION ALL
SELECT 'shared.family_types', count(*), 5 FROM shared.family_types
UNION ALL
SELECT 'shared.age_options', count(*), 103 FROM shared.age_options
UNION ALL
SELECT 'shared.height_options', count(*), 38 FROM shared.height_options
UNION ALL
SELECT 'shared.sibling_counts', count(*), 12 FROM shared.sibling_counts
UNION ALL
SELECT 'shared.married_sibling_counts', count(*), 100 FROM shared.married_sibling_counts
UNION ALL
SELECT 'shared.qualifications', count(*), 8 FROM shared.qualifications
UNION ALL
SELECT 'shared.states', count(*), 37 FROM shared.states
UNION ALL
SELECT 'shared.districts', count(*), 829 FROM shared.districts
UNION ALL
SELECT 'shared.courses', count(*), 74 FROM shared.courses
UNION ALL
SELECT 'namma_devanga_matrimony.castes', count(*), 3 FROM namma_devanga_matrimony.castes
)
SELECT table_name, actual, expected,
       CASE WHEN actual = expected THEN 'PASS' ELSE 'REVIEW' END AS result
FROM counts ORDER BY table_name;

SELECT kind, count(*) FROM shared.states GROUP BY kind ORDER BY kind;

SELECT s.name AS state, count(d.id) AS district_options
FROM shared.states s JOIN shared.districts d ON d.state_id = s.id
GROUP BY s.id, s.name, s.sort_order ORDER BY s.sort_order;

-- Every parent must have an Other choice. Expected: zero rows.
SELECT s.name AS state_missing_other
FROM shared.states s
WHERE NOT EXISTS (
    SELECT 1 FROM shared.districts d WHERE d.state_id = s.id AND d.code = 'OTHER' AND d.is_active
);
SELECT q.name AS qualification_missing_other
FROM shared.qualifications q
WHERE NOT EXISTS (
    SELECT 1 FROM shared.courses c WHERE c.qualification_id = q.id AND c.code = 'OTHER' AND c.is_active
);

-- Runtime can SELECT but cannot INSERT/UPDATE/DELETE these masters.
-- Expected: true, false, false, false in each row.
SELECT table_name,
    has_table_privilege('namma_devanga_app', table_name, 'SELECT') AS can_read,
    has_table_privilege('namma_devanga_app', table_name, 'INSERT') AS can_insert,
    has_table_privilege('namma_devanga_app', table_name, 'UPDATE') AS can_update,
    has_table_privilege('namma_devanga_app', table_name, 'DELETE') AS can_delete
FROM (VALUES
    ('shared.profile_created_by'),
    ('shared.genders'),
    ('shared.marital_statuses'),
    ('shared.physical_statuses'),
    ('shared.languages'),
    ('shared.rashis'),
    ('shared.nakshatras'),
    ('shared.kuja_dosham_options'),
    ('shared.eating_habits'),
    ('shared.smoking_habits'),
    ('shared.drinking_habits'),
    ('shared.weight_units'),
    ('shared.employment_statuses'),
    ('shared.employment_sectors'),
    ('shared.income_ranges'),
    ('shared.family_types'),
    ('shared.age_options'),
    ('shared.height_options'),
    ('shared.sibling_counts'),
    ('shared.married_sibling_counts'),
    ('shared.qualifications'),
    ('shared.states'),
    ('shared.districts'),
    ('shared.courses'),
    ('namma_devanga_matrimony.castes')
) AS masters(table_name)
ORDER BY table_name;
