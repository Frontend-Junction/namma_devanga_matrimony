-- Run once as PostgreSQL administrator in namma_matrimony, after Batch 6.
BEGIN;
DO $$ BEGIN
  IF current_database() <> 'namma_matrimony' THEN
    RAISE EXCEPTION 'Connect to namma_matrimony first.';
  END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;

-- Access JWTs carry a session UUID. Every authenticated request checks this row,
-- the current user/account and (for members) the current profile approval status.
CREATE TABLE namma_devanga_matrimony.auth_sessions (
  session_id uuid PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES namma_devanga_matrimony.users(user_id) ON DELETE CASCADE,
  role_at_login varchar(10) NOT NULL CHECK (role_at_login IN ('MEMBER','ADMIN')),
  environment varchar(11) NOT NULL CHECK (environment IN ('development','test','production')),
  mfa_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK ((role_at_login='ADMIN') = (mfa_verified_at IS NOT NULL))
);
CREATE INDEX auth_sessions_user_idx ON namma_devanga_matrimony.auth_sessions(user_id);
CREATE INDEX auth_sessions_expiry_idx ON namma_devanga_matrimony.auth_sessions(expires_at);

-- Each refresh credential is randomly generated, stored as a SHA-256 digest only.
-- Consumed hashes remain until session cleanup so replay can revoke the entire session.
CREATE TABLE namma_devanga_matrimony.auth_refresh_tokens (
  token_hash char(64) PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  session_id uuid NOT NULL REFERENCES namma_devanga_matrimony.auth_sessions(session_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  used_at timestamptz
);
CREATE INDEX auth_refresh_session_idx ON namma_devanga_matrimony.auth_refresh_tokens(session_id);
CREATE UNIQUE INDEX auth_refresh_one_current_idx
  ON namma_devanga_matrimony.auth_refresh_tokens(session_id) WHERE used_at IS NULL;

-- Admin credentials are provisioned by DBA only. AES-256-GCM encrypted TOTP seed:
-- 12-byte IV + 16-byte tag + 20-byte ciphertext. No plaintext seed in database.
CREATE TABLE namma_devanga_matrimony.admin_mfa_credentials (
  user_id bigint PRIMARY KEY REFERENCES namma_devanga_matrimony.users(user_id) ON DELETE CASCADE,
  encrypted_secret bytea NOT NULL CHECK (octet_length(encrypted_secret)=48),
  last_counter bigint NOT NULL DEFAULT -1 CHECK (last_counter >= -1),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE namma_devanga_matrimony.profile_review_history (
  review_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  profile_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE RESTRICT,
  admin_user_id bigint NOT NULL REFERENCES namma_devanga_matrimony.users(user_id) ON DELETE RESTRICT,
  previous_status varchar(10) NOT NULL CHECK (previous_status='PENDING'),
  new_status varchar(10) NOT NULL CHECK (new_status IN ('APPROVED','REJECTED')),
  reason varchar(500),
  reviewed_at timestamptz NOT NULL,
  CHECK (new_status <> 'REJECTED' OR nullif(btrim(reason),'') IS NOT NULL)
);
CREATE INDEX profile_review_history_profile_idx
  ON namma_devanga_matrimony.profile_review_history(profile_id, reviewed_at DESC);

-- Narrow grants: no direct application role changes or direct review writes.
GRANT SELECT ON namma_devanga_matrimony.auth_sessions TO namma_devanga_app;
GRANT INSERT (session_id,user_id,role_at_login,environment,mfa_verified_at,expires_at)
  ON namma_devanga_matrimony.auth_sessions TO namma_devanga_app;
GRANT UPDATE (revoked_at) ON namma_devanga_matrimony.auth_sessions TO namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.auth_refresh_tokens TO namma_devanga_app;
GRANT INSERT (token_hash,session_id) ON namma_devanga_matrimony.auth_refresh_tokens TO namma_devanga_app;
GRANT UPDATE (used_at) ON namma_devanga_matrimony.auth_refresh_tokens TO namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.admin_mfa_credentials TO namma_devanga_app;
GRANT UPDATE (last_counter) ON namma_devanga_matrimony.admin_mfa_credentials TO namma_devanga_app;
GRANT UPDATE (last_login_at) ON namma_devanga_matrimony.users TO namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.profile_review_history TO namma_devanga_app;

-- A protected, atomic admin decision. Caller must supply a live admin session
-- issued after MFA. The application queues the notification in the SAME transaction.
CREATE FUNCTION namma_devanga_matrimony.review_pending_profile(
  p_admin_id bigint, p_session_id uuid, p_environment text,
  p_matrimony_id text, p_decision text, p_reason text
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
  IF p_environment IS NULL OR p_environment NOT IN ('development','test','production') OR
     p_decision IS NULL OR p_decision NOT IN ('APPROVED','REJECTED') OR
     length(coalesce(p_reason,'')) > 500 OR
     (p_decision='REJECTED' AND nullif(btrim(coalesce(p_reason,'')),'') IS NULL) THEN
    RAISE EXCEPTION 'Invalid decision' USING ERRCODE='ND001';
  END IF;
  v_reason := nullif(btrim(coalesce(p_reason,'')),'');
  PERFORM 1
    FROM namma_devanga_matrimony.auth_sessions s
    JOIN namma_devanga_matrimony.users u ON u.user_id=s.user_id
    JOIN namma_devanga_matrimony.admin_mfa_credentials m ON m.user_id=u.user_id
    WHERE s.session_id=p_session_id AND s.user_id=p_admin_id
      AND s.environment=p_environment AND s.role_at_login='ADMIN'
      AND s.mfa_verified_at IS NOT NULL AND s.revoked_at IS NULL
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
REVOKE ALL ON FUNCTION namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text) TO namma_devanga_app;
COMMIT;
