-- Batch 28: allow a withdrawn interest to be sent again.
-- Run in namma_matrimony after migration 021. All prior attempts are retained.
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'namma_matrimony' THEN
   RAISE EXCEPTION 'Connect to namma_matrimony first.';
 END IF;
 IF to_regprocedure('namma_devanga_matrimony.member_discovery_gender(bigint)') IS NULL OR
    to_regclass('namma_devanga_matrimony.member_interests') IS NULL THEN
   RAISE EXCEPTION 'Apply the earlier member discovery migrations first.';
 END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;

-- A new send supersedes (never deletes) only the old withdrawn attempt.
ALTER TABLE namma_devanga_matrimony.member_interests
 ADD COLUMN IF NOT EXISTS superseded_at timestamptz;
DO $$ BEGIN
 IF NOT EXISTS (
   SELECT 1 FROM pg_constraint WHERE conrelid='namma_devanga_matrimony.member_interests'::regclass
     AND conname='member_interests_superseded_withdrawn_ck'
 ) THEN
   ALTER TABLE namma_devanga_matrimony.member_interests
     ADD CONSTRAINT member_interests_superseded_withdrawn_ck
     CHECK (superseded_at IS NULL OR (status='WITHDRAWN' AND superseded_at>=withdrawn_at));
 END IF;
END $$;
-- Create the current-pair uniqueness guarantee before dropping the old
-- lifetime-pair index. Existing rows remain current; safe to rerun.
CREATE UNIQUE INDEX IF NOT EXISTS member_interests_current_pair_idx
 ON namma_devanga_matrimony.member_interests
 ((LEAST(sender_profile_id,recipient_profile_id)),(GREATEST(sender_profile_id,recipient_profile_id)))
 WHERE superseded_at IS NULL;
DROP INDEX IF EXISTS namma_devanga_matrimony.member_interests_pair_idx;

CREATE OR REPLACE FUNCTION namma_devanga_matrimony.send_member_interest(
 p_user_id bigint,p_session_id uuid,p_environment text,p_matrimony_id text
) RETURNS TABLE(interest_id bigint,status text,created_at timestamptz,updated_at timestamptz,changed boolean,notification_recipient text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_actor bigint; v_target bigint; v_email text; v_row namma_devanga_matrimony.member_interests%ROWTYPE;
BEGIN
 IF p_matrimony_id IS NULL OR p_matrimony_id !~ '^NDM[0-9]{8,19}$' THEN
   RAISE EXCEPTION 'Invalid interest input' USING ERRCODE='NS006';
 END IF;
 v_actor:=namma_devanga_matrimony.lock_social_actor(p_user_id,p_session_id,p_environment);
 SELECT p.profile_id INTO v_target FROM namma_devanga_matrimony.member_profiles p WHERE p.matrimony_id=p_matrimony_id;
 IF v_target=v_actor THEN RAISE EXCEPTION 'No self interest' USING ERRCODE='NS003'; END IF;
 v_email:=namma_devanga_matrimony.lock_social_candidate(v_target,p_environment);
 IF NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_profiles p WHERE p.profile_id=v_target
    AND p.gender_id=namma_devanga_matrimony.member_discovery_gender(v_actor)) THEN
    RAISE EXCEPTION 'Member unavailable' USING ERRCODE='NS002'; END IF;
 

 SELECT i.* INTO v_row FROM namma_devanga_matrimony.member_interests i
 WHERE LEAST(i.sender_profile_id,i.recipient_profile_id)=LEAST(v_actor,v_target)
   AND GREATEST(i.sender_profile_id,i.recipient_profile_id)=GREATEST(v_actor,v_target)
   AND i.superseded_at IS NULL
 FOR UPDATE;
 IF FOUND THEN
   IF v_row.sender_profile_id=v_actor AND v_row.status='PENDING' THEN
     RETURN QUERY SELECT v_row.interest_id,v_row.status::text,v_row.created_at,v_row.updated_at,false,NULL::text;
     RETURN;
   END IF;
   -- Only the original sender may resend a withdrawn request. Keep the
   -- old terminal attempt and its notification identity; a new attempt
   -- receives a new interest_id so stale actions cannot affect it.
   IF v_row.sender_profile_id=v_actor AND v_row.status='WITHDRAWN' THEN
     UPDATE namma_devanga_matrimony.member_interests i
       SET superseded_at=clock_timestamp()
       WHERE i.interest_id=v_row.interest_id;
   ELSE
     RAISE EXCEPTION 'Existing interest between members' USING ERRCODE='NS004';
   END IF;
 END IF;

 INSERT INTO namma_devanga_matrimony.member_interests AS i(sender_profile_id,recipient_profile_id)
   VALUES(v_actor,v_target) RETURNING i.* INTO v_row;
 RETURN QUERY SELECT v_row.interest_id,v_row.status::text,v_row.created_at,v_row.updated_at,true,v_email;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.send_member_interest(bigint,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.send_member_interest(bigint,uuid,text,text) TO namma_devanga_app;
COMMIT;
