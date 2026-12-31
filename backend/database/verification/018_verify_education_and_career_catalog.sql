-- Run after the migration in namma_matrimony. Read-only.
SELECT 'Qualification levels' AS catalog, count(*) AS active_count FROM shared.qualifications WHERE is_active
UNION ALL SELECT 'Course / specialization',count(*) FROM shared.courses WHERE is_active
UNION ALL SELECT 'Employment sectors',count(*) FROM shared.employment_sectors WHERE is_active
UNION ALL SELECT 'Occupations / designations',count(*) FROM shared.occupations WHERE is_active;

SELECT q.name AS qualification, count(c.id) AS course_count
FROM shared.qualifications q LEFT JOIN shared.courses c ON c.qualification_id=q.id AND c.is_active
WHERE q.is_active GROUP BY q.id,q.name,q.sort_order ORDER BY q.sort_order;

SELECT table_name,column_name,data_type
FROM information_schema.columns
WHERE table_schema='namma_devanga_matrimony'
AND ((table_name='member_education' AND column_name IN ('occupation_id','occupation_other','course_id'))
 OR (table_name='member_partner_preferences' AND column_name IN ('partner_occupation_ids','partner_occupations_other','partner_course_ids')))
ORDER BY table_name,column_name;
