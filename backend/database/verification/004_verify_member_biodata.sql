-- Run as administrator in namma_matrimony. Read-only; no passwords, OTPs or photo bytes.
SELECT table_name
FROM information_schema.tables
WHERE table_schema='namma_devanga_matrimony'
  AND table_name IN ('member_profiles','member_education','member_family',
    'member_partner_preferences','member_profile_languages','member_profile_photos')
ORDER BY table_name;

-- Expect: true, true, false, false, false
SELECT
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','full_name','INSERT') AS can_insert_profile,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profile_photos','image_data','INSERT') AS can_insert_photo,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','approval_status','INSERT') AS can_override_initial_status,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','approval_status','UPDATE') AS can_approve_profile,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','DELETE') AS can_delete_profile;

-- Check submitted profile summaries, later after an API test.
SELECT p.matrimony_id, p.approval_status, p.created_at, 
  count(ph.photo_id) AS photo_count,
  count(ph.photo_id) FILTER (WHERE ph.is_primary) AS primary_count,
  coalesce(sum(ph.size_bytes), 0) AS total_photo_bytes
FROM namma_devanga_matrimony.member_profiles p
LEFT JOIN namma_devanga_matrimony.member_profile_photos ph USING (profile_id)
GROUP BY p.profile_id
ORDER BY p.created_at DESC LIMIT 20;
