-- Run in namma_matrimony after migration 019. Read only.
SELECT count(*) AS qualification_choices, count(*) FILTER (WHERE legacy_level_id IS NOT NULL) AS specific_degrees FROM shared.qualifications WHERE is_active;
SELECT category AS education_group, count(*) AS choices FROM shared.qualifications WHERE is_active GROUP BY category ORDER BY category;
SELECT category AS occupation_group, count(*) AS choices FROM shared.occupations WHERE is_active GROUP BY category ORDER BY category;
SELECT q.name AS degree, count(*) AS course_choices
FROM shared.qualifications q JOIN shared.qualification_course_options l ON l.qualification_id=q.id JOIN shared.courses c ON c.id=l.course_id
WHERE q.is_active AND c.is_active GROUP BY q.name ORDER BY q.name;
SELECT column_name,data_type,character_maximum_length FROM information_schema.columns WHERE table_schema='namma_devanga_matrimony' AND table_name='member_education' AND column_name IN ('education_detail','occupation_detail');
