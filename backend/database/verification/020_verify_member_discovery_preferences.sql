-- Read-only verification. Run in namma_matrimony after migration 020.
SELECT current_database() AS database_name,
       to_regclass('shared.occupations') AS occupation_catalog_018,
       to_regclass('shared.qualification_course_links') AS qualification_links_019,
       to_regprocedure('namma_devanga_matrimony.member_discovery_gender(bigint)') AS visibility_function_020;

SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema='namma_devanga_matrimony' AND table_name='member_partner_preferences'
  AND column_name IN ('partner_rashi_id','partner_rashi_other','partner_nakshatra_id','partner_nakshatra_other')
ORDER BY column_name;

SELECT has_function_privilege('namma_devanga_app',
  'namma_devanga_matrimony.member_discovery_gender(bigint)' ,'EXECUTE') AS discovery_function_allowed,
  has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_partner_preferences','partner_rashi_id','INSERT') AS partner_rashi_insert_allowed;

-- Aggregate only; no members' contact details or personal data.
SELECT g.code AS viewer_gender,
       count(eligible.gender_id) AS approved_active_members,
       CASE g.code WHEN 'MALE_GROOM' THEN 'FEMALE_BRIDE'
         WHEN 'FEMALE_BRIDE' THEN 'MALE_GROOM' ELSE g.code END AS discoverable_gender
FROM shared.genders g
LEFT JOIN (
  SELECT p.gender_id FROM namma_devanga_matrimony.member_profiles p
  JOIN namma_devanga_matrimony.users u ON u.user_id=p.user_id
  WHERE p.approval_status='APPROVED' AND u.role='MEMBER' AND u.account_status='ACTIVE'
   AND u.email_verified_at IS NOT NULL AND u.mobile_verified_at IS NOT NULL
) eligible ON eligible.gender_id=g.id
GROUP BY g.code
ORDER BY g.code;
