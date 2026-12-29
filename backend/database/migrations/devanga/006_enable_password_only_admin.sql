-- Run once AFTER existing Batch 7 migration 005. Stop backend before applying.
-- No user/profile/password data is deleted. Sessions issued to admins are revoked.
BEGIN;
DO $$ BEGIN
  IF current_database() <> 'namma_matrimony' THEN
    RAISE EXCEPTION 'Connect to namma_matrimony first.';
  END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;

-- Find the original unnamed Batch 7 constraint without relying on its generated name.
DO $$
DECLARE v_count integer; v_name text;
BEGIN
  SELECT count(*),min(conname::text) INTO v_count,v_name
    FROM pg_catalog.pg_constraint
    WHERE conrelid='namma_devanga_matrimony.auth_sessions'::regclass AND contype='c'
      AND pg_get_constraintdef(oid) LIKE '%role_at_login%'
      AND pg_get_constraintdef(oid) LIKE '%mfa_verified_at%';
  IF v_count <> 1 OR v_name='auth_sessions_mfa_admin_only' THEN
    RAISE EXCEPTION 'Original Batch 7 MFA constraint not found, or migration already applied. Inspect before proceeding.';
  END IF;
  EXECUTE format('ALTER TABLE namma_devanga_matrimony.auth_sessions DROP CONSTRAINT %I',v_name);
END $$;
ALTER TABLE namma_devanga_matrimony.auth_sessions ADD CONSTRAINT auth_sessions_mfa_admin_only
  CHECK (role_at_login='ADMIN' OR mfa_verified_at IS NULL);

-- Require new login after migration; only ADMIN sessions are affected.
UPDATE namma_devanga_matrimony.auth_sessions SET revoked_at=clock_timestamp()
  WHERE role_at_login='ADMIN' AND revoked_at IS NULL;

-- New review overload. The original six-argument function remains strict-MFA.
-- Mode is supplied only by trusted server configuration, never by request body.
CREATE FUNCTION namma_devanga_matrimony.review_pending_profile(
  p_admin_id bigint, p_session_id uuid, p_environment text,
  p_matrimony_id text, p_decision text, p_reason text, p_mfa_required boolean
) RETURNS TABLE (
  review_id bigint, matrimony_id text, approval_status text,
  reviewed_at timestamptz, recipient text
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE v_profile_id bigint; v_member_role text; v_account_status text;
  v_status text; v_email text; v_email_mode text; v_mobile_mode text;
  v_when timestamptz; v_review_id bigint; v_reason text;
BEGIN
  IF p_mfa_required IS NULL OR p_environment IS NULL OR p_environment NOT IN ('development','test','production') OR
     p_decision IS NULL OR p_decision NOT IN ('APPROVED','REJECTED') OR
     length(coalesce(p_reason,'')) > 500 OR
     (p_decision='REJECTED' AND nullif(btrim(coalesce(p_reason,'')),'') IS NULL) THEN
    RAISE EXCEPTION 'Invalid decision' USING ERRCODE='ND001';
  END IF;
  v_reason := nullif(btrim(coalesce(p_reason,'')),'');
  PERFORM 1
    FROM namma_devanga_matrimony.auth_sessions s
    JOIN namma_devanga_matrimony.users u ON u.user_id=s.user_id
    WHERE s.session_id=p_session_id AND s.user_id=p_admin_id
      AND s.environment=p_environment AND s.role_at_login='ADMIN'
      AND s.revoked_at IS NULL
      AND ((p_mfa_required AND s.mfa_verified_at IS NOT NULL
            AND EXISTS (SELECT 1 FROM namma_devanga_matrimony.admin_mfa_credentials m WHERE m.user_id=u.user_id))
           OR (NOT p_mfa_required AND s.mfa_verified_at IS NULL))
      AND s.expires_at > clock_timestamp()
      AND u.role='ADMIN' AND u.account_status='ACTIVE'
    FOR UPDATE OF s,u;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admin session required' USING ERRCODE='ND002';
  END IF;

  SELECT p.profile_id,p.approval_status,u.email,u.role,u.account_status,
         u.email_verification_mode,u.mobile_verification_mode
  INTO v_profile_id,v_status,v_email,v_member_role,v_account_status,v_email_mode,v_mobile_mode
  FROM namma_devanga_matrimony.member_profiles p
  JOIN namma_devanga_matrimony.users u ON u.user_id=p.user_id
  WHERE p.matrimony_id=p_matrimony_id
  FOR UPDATE OF p,u;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found' USING ERRCODE='ND003';
  END IF;
  IF v_status <> 'PENDING' THEN
    RAISE EXCEPTION 'Already reviewed' USING ERRCODE='ND004';
  END IF;
  IF v_member_role <> 'MEMBER' OR v_account_status <> 'ACTIVE' OR
     (p_environment='production' AND
      (v_email_mode IS DISTINCT FROM 'SMTP' OR v_mobile_mode IS DISTINCT FROM 'SMS')) THEN
    RAISE EXCEPTION 'Member account not eligible for review' USING ERRCODE='ND005';
  END IF;
  v_when := clock_timestamp();
  UPDATE namma_devanga_matrimony.member_profiles p
    SET approval_status=p_decision, reviewed_at=v_when,
        reviewed_by=p_admin_id, review_reason=v_reason, updated_at=v_when
    WHERE p.profile_id=v_profile_id;
  INSERT INTO namma_devanga_matrimony.profile_review_history AS h
    (profile_id,admin_user_id,previous_status,new_status,reason,reviewed_at)
    VALUES (v_profile_id,p_admin_id,'PENDING',p_decision,v_reason,v_when)
    RETURNING h.review_id INTO v_review_id;
  RETURN QUERY SELECT v_review_id,p_matrimony_id,p_decision,v_when,v_email;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text,boolean) TO namma_devanga_app;
COMMIT;
