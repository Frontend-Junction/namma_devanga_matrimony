-- Read-only verification, as PostgreSQL DBA connected to namma_matrimony.
SELECT table_name FROM information_schema.tables
WHERE table_schema='namma_devanga_matrimony' AND table_name IN ('member_profile_edit_history','member_saved_searches')
ORDER BY table_name;

SELECT column_name,data_type,is_nullable,column_default
FROM information_schema.columns
WHERE table_schema='namma_devanga_matrimony' AND table_name='member_profiles' AND column_name='revision';

-- Expected: true,true,true,false,false,false,false,false,true.
SELECT
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.submit_member_profile_edit(bigint,uuid,text,bigint,jsonb,jsonb,jsonb,integer,jsonb)','EXECUTE') AS can_submit_guarded_edit,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_saved_searches','criteria','INSERT') AS can_insert_saved_search,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_saved_searches','criteria','UPDATE') AS can_update_saved_search,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','approval_status','UPDATE') AS can_directly_approve,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','full_name','UPDATE') AS can_directly_edit,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.member_profile_photos','DELETE') AS can_directly_delete_photos,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.member_profile_edit_history','INSERT') AS can_directly_write_edit_audit,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.users','role','UPDATE') AS can_promote_user,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text,boolean)','EXECUTE') AS batch7_review_still_available;

-- Existing IDs, approval status and photos stay intact until a successful edit.
SELECT p.matrimony_id,p.revision,p.approval_status,count(ph.photo_id) AS photo_count,
       count(ph.photo_id) FILTER (WHERE ph.is_primary) AS primary_count
FROM namma_devanga_matrimony.member_profiles p
LEFT JOIN namma_devanga_matrimony.member_profile_photos ph USING(profile_id)
GROUP BY p.profile_id,p.matrimony_id,p.revision,p.approval_status ORDER BY p.profile_id;

SELECT count(*) AS saved_search_count FROM namma_devanga_matrimony.member_saved_searches;
SELECT edit_id,profile_id,previous_revision,new_revision,previous_approval_status,new_approval_status,submitted_at
FROM namma_devanga_matrimony.member_profile_edit_history ORDER BY edit_id DESC;
