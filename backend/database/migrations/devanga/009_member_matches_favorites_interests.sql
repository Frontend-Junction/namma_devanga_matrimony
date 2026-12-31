-- Batch 9. Run once after successful Batch 8, as PostgreSQL DBA.
-- Stop the API and email worker before applying. Existing data is retained.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'namma_matrimony' THEN
   RAISE EXCEPTION 'Connect to namma_matrimony first.';
 END IF;
 IF to_regclass('namma_devanga_matrimony.member_saved_searches') IS NULL OR
    to_regclass('namma_devanga_matrimony.member_profile_edit_history') IS NULL OR
    to_regprocedure('namma_devanga_matrimony.submit_member_profile_edit(bigint,uuid,text,bigint,jsonb,jsonb,jsonb,integer,jsonb)') IS NULL OR
    to_regclass('namma_devanga_matrimony.email_notification_queue') IS NULL THEN
   RAISE EXCEPTION 'Complete Batch 5 and Batch 8 migrations before Batch 9.';
 END IF;
 IF to_regclass('namma_devanga_matrimony.member_favorites') IS NOT NULL OR
    to_regclass('namma_devanga_matrimony.member_interests') IS NOT NULL THEN
   RAISE EXCEPTION 'Batch 9 objects already exist. Inspect before proceeding.';
 END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;

CREATE TABLE namma_devanga_matrimony.member_favorites (
 owner_profile_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE CASCADE,
 favorite_profile_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(owner_profile_id,favorite_profile_id),
 CHECK(owner_profile_id<>favorite_profile_id)
);
CREATE INDEX member_favorites_owner_recent_idx
 ON namma_devanga_matrimony.member_favorites(owner_profile_id,created_at DESC,favorite_profile_id DESC);
CREATE INDEX member_favorites_target_idx ON namma_devanga_matrimony.member_favorites(favorite_profile_id);

CREATE TABLE namma_devanga_matrimony.member_interests (
 interest_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 sender_profile_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE CASCADE,
 recipient_profile_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE CASCADE,
 status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACCEPTED','REJECTED','WITHDRAWN')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 responded_at timestamptz,
 withdrawn_at timestamptz,
 CHECK(sender_profile_id<>recipient_profile_id),
 CHECK(
   (status='PENDING' AND responded_at IS NULL AND withdrawn_at IS NULL) OR
   (status IN ('ACCEPTED','REJECTED') AND responded_at IS NOT NULL AND withdrawn_at IS NULL) OR
   (status='WITHDRAWN' AND responded_at IS NULL AND withdrawn_at IS NOT NULL)
 )
);
-- Exactly one interest ever per unordered pair, not one per direction.
CREATE UNIQUE INDEX member_interests_pair_idx ON namma_devanga_matrimony.member_interests
 ((LEAST(sender_profile_id,recipient_profile_id)),(GREATEST(sender_profile_id,recipient_profile_id)));
CREATE INDEX member_interests_sent_idx ON namma_devanga_matrimony.member_interests(sender_profile_id,status,created_at DESC,interest_id DESC);
CREATE INDEX member_interests_received_idx ON namma_devanga_matrimony.member_interests(recipient_profile_id,status,created_at DESC,interest_id DESC);
REVOKE ALL ON namma_devanga_matrimony.member_favorites,namma_devanga_matrimony.member_interests FROM PUBLIC,namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.member_favorites,namma_devanga_matrimony.member_interests TO namma_devanga_app;

-- Batch 5 had a one-received-interest-email-per-recipient-per-IST-day cap.
-- Replace ONLY that extra cap with per-event uniqueness (existing UNIQUE
-- event_type,event_id,recipient stays). No historical messages are deleted.
DROP INDEX IF EXISTS namma_devanga_matrimony.one_interest_email_per_day_idx;

-- Private helpers. Lock the authenticated session, profile and account before
-- any social write. Profile edits/revocations and social writes serialize.
CREATE FUNCTION namma_devanga_matrimony.lock_social_actor(
 p_user_id bigint,p_session_id uuid,p_environment text
) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_id bigint;
BEGIN
 SELECT p.profile_id INTO v_id
 FROM namma_devanga_matrimony.member_profiles p
 JOIN namma_devanga_matrimony.users u ON u.user_id=p.user_id
 JOIN namma_devanga_matrimony.auth_sessions s ON s.user_id=u.user_id
 WHERE u.user_id=p_user_id AND s.session_id=p_session_id AND s.environment=p_environment
   AND p_environment IN ('development','test','production')
   AND s.role_at_login='MEMBER' AND s.mfa_verified_at IS NULL AND s.revoked_at IS NULL
   AND s.expires_at>clock_timestamp() AND u.role='MEMBER' AND u.account_status='ACTIVE'
   AND p.approval_status='APPROVED' AND u.email_verified_at IS NOT NULL AND u.mobile_verified_at IS NOT NULL
   AND (p_environment<>'production' OR (u.email_verification_mode='SMTP' AND u.mobile_verification_mode='SMS'))
 FOR UPDATE OF p,u,s;
 IF NOT FOUND THEN RAISE EXCEPTION 'Current approved member session required' USING ERRCODE='NS001'; END IF;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.lock_social_actor(bigint,uuid,text) FROM PUBLIC,namma_devanga_app;

CREATE FUNCTION namma_devanga_matrimony.lock_social_candidate(p_profile_id bigint,p_environment text)
 RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_email text;
BEGIN
 SELECT u.email::text INTO v_email
 FROM namma_devanga_matrimony.member_profiles p
 JOIN namma_devanga_matrimony.users u ON u.user_id=p.user_id
 WHERE p.profile_id=p_profile_id AND u.role='MEMBER' AND u.account_status='ACTIVE'
   AND p.approval_status='APPROVED' AND u.email_verified_at IS NOT NULL AND u.mobile_verified_at IS NOT NULL
   AND (p_environment<>'production' OR (u.email_verification_mode='SMTP' AND u.mobile_verification_mode='SMS'))
   AND p.date_of_birth<=((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date-interval '18 years')::date
   AND p.date_of_birth>((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date-interval '121 years')::date
 FOR UPDATE OF p,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Member unavailable' USING ERRCODE='NS002'; END IF;
 RETURN v_email;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.lock_social_candidate(bigint,text) FROM PUBLIC,namma_devanga_app;

CREATE FUNCTION namma_devanga_matrimony.set_member_favorite(
 p_user_id bigint,p_session_id uuid,p_environment text,p_matrimony_id text,p_add boolean
) RETURNS TABLE(is_favorite boolean,changed boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_actor bigint; v_target bigint; v_count bigint;
BEGIN
 IF p_add IS NULL OR p_matrimony_id IS NULL OR p_matrimony_id !~ '^NDM[0-9]{8,19}$' THEN
   RAISE EXCEPTION 'Invalid favorite input' USING ERRCODE='NS006';
 END IF;
 v_actor:=namma_devanga_matrimony.lock_social_actor(p_user_id,p_session_id,p_environment);
 SELECT p.profile_id INTO v_target FROM namma_devanga_matrimony.member_profiles p WHERE p.matrimony_id=p_matrimony_id;
 IF v_target=v_actor THEN RAISE EXCEPTION 'No self favorites' USING ERRCODE='NS003'; END IF;
 IF p_add THEN
   PERFORM namma_devanga_matrimony.lock_social_candidate(v_target,p_environment);
   INSERT INTO namma_devanga_matrimony.member_favorites(owner_profile_id,favorite_profile_id)
      VALUES(v_actor,v_target) ON CONFLICT DO NOTHING;
   GET DIAGNOSTICS v_count=ROW_COUNT;
   RETURN QUERY SELECT true,v_count>0;
 ELSE
   -- Remove a prior favorite even if the candidate is now hidden. For a
   -- nonexistent ID, return the same no-op response without leaking existence.
   DELETE FROM namma_devanga_matrimony.member_favorites f WHERE f.owner_profile_id=v_actor AND f.favorite_profile_id=v_target;
   GET DIAGNOSTICS v_count=ROW_COUNT;
   RETURN QUERY SELECT false,v_count>0;
 END IF;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.set_member_favorite(bigint,uuid,text,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.set_member_favorite(bigint,uuid,text,text,boolean) TO namma_devanga_app;

CREATE FUNCTION namma_devanga_matrimony.send_member_interest(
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

 SELECT i.* INTO v_row FROM namma_devanga_matrimony.member_interests i
 WHERE LEAST(i.sender_profile_id,i.recipient_profile_id)=LEAST(v_actor,v_target)
   AND GREATEST(i.sender_profile_id,i.recipient_profile_id)=GREATEST(v_actor,v_target)
 FOR UPDATE;
 IF FOUND THEN
   IF v_row.sender_profile_id=v_actor AND v_row.status='PENDING' THEN
     RETURN QUERY SELECT v_row.interest_id,v_row.status::text,v_row.created_at,v_row.updated_at,false,NULL::text;
     RETURN;
   END IF;
   RAISE EXCEPTION 'Existing interest between members' USING ERRCODE='NS004';
 END IF;

 INSERT INTO namma_devanga_matrimony.member_interests AS i(sender_profile_id,recipient_profile_id)
   VALUES(v_actor,v_target) RETURNING i.* INTO v_row;
 RETURN QUERY SELECT v_row.interest_id,v_row.status::text,v_row.created_at,v_row.updated_at,true,v_email;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.send_member_interest(bigint,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.send_member_interest(bigint,uuid,text,text) TO namma_devanga_app;

CREATE FUNCTION namma_devanga_matrimony.respond_member_interest(
 p_user_id bigint,p_session_id uuid,p_environment text,p_interest_id bigint,p_action text
) RETURNS TABLE(interest_id bigint,status text,created_at timestamptz,updated_at timestamptz,changed boolean,notification_recipient text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_actor bigint; v_email text; v_next text; v_now timestamptz;
 v_row namma_devanga_matrimony.member_interests%ROWTYPE;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('ACCEPT','REJECT','WITHDRAW') OR p_interest_id IS NULL OR p_interest_id<1 THEN
   RAISE EXCEPTION 'Invalid interest action' USING ERRCODE='NS006';
 END IF;
 v_actor:=namma_devanga_matrimony.lock_social_actor(p_user_id,p_session_id,p_environment);
 SELECT i.* INTO v_row FROM namma_devanga_matrimony.member_interests i
 WHERE i.interest_id=p_interest_id AND (i.sender_profile_id=v_actor OR i.recipient_profile_id=v_actor) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Interest not found' USING ERRCODE='NS005'; END IF;
 IF (p_action='WITHDRAW' AND v_row.sender_profile_id<>v_actor) OR
    (p_action IN ('ACCEPT','REJECT') AND v_row.recipient_profile_id<>v_actor) THEN
   RAISE EXCEPTION 'Interest action not permitted' USING ERRCODE='NS007';
 END IF;
 v_next:=CASE p_action WHEN 'ACCEPT' THEN 'ACCEPTED' WHEN 'REJECT' THEN 'REJECTED' ELSE 'WITHDRAWN' END;
 -- Idempotent own retry of the same terminal action; no duplicate email.
 IF v_row.status=v_next THEN
   RETURN QUERY SELECT v_row.interest_id,v_row.status::text,v_row.created_at,v_row.updated_at,false,NULL::text;
   RETURN;
 END IF;
 IF v_row.status<>'PENDING' THEN RAISE EXCEPTION 'Interest already resolved' USING ERRCODE='NS004'; END IF;
 -- Accept only another currently visible member. Reject and withdraw remain
 -- possible even if the other member is pending review or unavailable.
 IF p_action='ACCEPT' THEN
   v_email:=namma_devanga_matrimony.lock_social_candidate(v_row.sender_profile_id,p_environment);
 END IF;
 v_now:=clock_timestamp();
 UPDATE namma_devanga_matrimony.member_interests AS i SET status=v_next,updated_at=v_now,
   responded_at=CASE WHEN v_next IN ('ACCEPTED','REJECTED') THEN v_now ELSE NULL END,
   withdrawn_at=CASE WHEN v_next='WITHDRAWN' THEN v_now ELSE NULL END
 WHERE i.interest_id=v_row.interest_id RETURNING i.* INTO v_row;
 RETURN QUERY SELECT v_row.interest_id,v_row.status::text,v_row.created_at,v_row.updated_at,true,v_email;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.respond_member_interest(bigint,uuid,text,bigint,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.respond_member_interest(bigint,uuid,text,bigint,text) TO namma_devanga_app;
COMMIT;
