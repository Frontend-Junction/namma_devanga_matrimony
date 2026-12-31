-- Read-only verification. Expected: all five columns TRUE.
SELECT
 EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='namma_devanga_matrimony'
   AND table_name='member_interests' AND column_name='superseded_at' AND is_nullable='YES') AS history_column_exists,
 EXISTS(SELECT 1 FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid
   WHERE i.indrelid='namma_devanga_matrimony.member_interests'::regclass
     AND c.relname='member_interests_current_pair_idx' AND i.indisunique AND i.indisvalid
     AND pg_get_expr(i.indpred,i.indrelid)='(superseded_at IS NULL)') AS current_pair_index_exists,
 to_regclass('namma_devanga_matrimony.member_interests_pair_idx') IS NULL AS old_lifetime_index_removed,
 position('superseded_at=clock_timestamp()' IN pg_get_functiondef(
   'namma_devanga_matrimony.send_member_interest(bigint,uuid,text,text)'::regprocedure))>0 AS resend_function_updated,
 has_function_privilege('namma_devanga_app',
   'namma_devanga_matrimony.send_member_interest(bigint,uuid,text,text)','EXECUTE') AS application_can_send;
