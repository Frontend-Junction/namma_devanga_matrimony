-- Read-only checks as DBA in namma_matrimony.
SELECT current_database() AS database_name,
 to_regclass('namma_devanga_matrimony.member_saved_searches') IS NOT NULL AS batch8_present,
 to_regclass('namma_devanga_matrimony.member_favorites') IS NOT NULL AS favorites_present,
 to_regclass('namma_devanga_matrimony.member_interests') IS NOT NULL AS interests_present;

-- Expected all true.
SELECT
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.set_member_favorite(bigint,uuid,text,text,boolean)','EXECUTE') AS can_set_favorite,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.send_member_interest(bigint,uuid,text,text)','EXECUTE') AS can_send_interest,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.respond_member_interest(bigint,uuid,text,bigint,text)','EXECUTE') AS can_respond_interest,
 NOT has_function_privilege('namma_devanga_app','namma_devanga_matrimony.lock_social_actor(bigint,uuid,text)','EXECUTE') AS actor_helper_private,
 NOT has_function_privilege('namma_devanga_app','namma_devanga_matrimony.lock_social_candidate(bigint,text)','EXECUTE') AS candidate_helper_private,
 NOT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.member_favorites','INSERT,UPDATE,DELETE') AS no_direct_favorite_writes,
 NOT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.member_interests','INSERT,UPDATE,DELETE') AS no_direct_interest_writes,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.submit_member_profile_edit(bigint,uuid,text,bigint,jsonb,jsonb,jsonb,integer,jsonb)','EXECUTE') AS batch8_edit_preserved,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text,boolean)','EXECUTE') AS batch7_review_preserved;

-- Expected all true. Partial daily suppression removed, stable event dedupe retained.
SELECT
 to_regclass('namma_devanga_matrimony.one_interest_email_per_day_idx') IS NULL AS daily_interest_suppression_removed,
 EXISTS (SELECT 1 FROM pg_catalog.pg_constraint c
    WHERE c.conrelid='namma_devanga_matrimony.email_notification_queue'::regclass
      AND c.contype='u'
      AND pg_get_constraintdef(c.oid)='UNIQUE (event_type, event_id, recipient)') AS per_event_email_dedupe_preserved,
 to_regclass('namma_devanga_matrimony.member_interests_pair_idx') IS NOT NULL AS unique_interest_pair_present;

SELECT count(*) AS total_favorites FROM namma_devanga_matrimony.member_favorites;
SELECT status,count(*) AS interests FROM namma_devanga_matrimony.member_interests GROUP BY status ORDER BY status;
SELECT event_type,status,count(*) AS notifications
 FROM namma_devanga_matrimony.email_notification_queue
 WHERE event_type IN ('INTEREST_RECEIVED','INTEREST_ACCEPTED')
 GROUP BY event_type,status ORDER BY event_type,status;
