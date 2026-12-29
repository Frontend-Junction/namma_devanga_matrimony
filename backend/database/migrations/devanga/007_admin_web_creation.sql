-- Run ONCE as PostgreSQL administrator connected to namma_matrimony.
-- Requires Batch 7 password-only update and migration 006.
BEGIN;
DO $$ BEGIN
  IF current_database() <> 'namma_matrimony' THEN
    RAISE EXCEPTION 'Connect to namma_matrimony first.';
  END IF;
  IF to_regprocedure('namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text,boolean)') IS NULL THEN
    RAISE EXCEPTION 'Apply migration 006 first.';
  END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;

CREATE TABLE namma_devanga_matrimony.admin_setup_gate (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  code_digest bytea CHECK (octet_length(code_digest)=32),
  expires_at timestamptz,
  CONSTRAINT setup_consistency CHECK ((code_digest IS NULL) = (expires_at IS NULL))
);
INSERT INTO namma_devanga_matrimony.admin_setup_gate(singleton) VALUES (true);
CREATE TABLE namma_devanga_matrimony.admin_creation_history (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_user_id bigint NOT NULL REFERENCES namma_devanga_matrimony.users(user_id) ON DELETE RESTRICT,
  created_by_admin_id bigint REFERENCES namma_devanga_matrimony.users(user_id) ON DELETE RESTRICT,
  creation_method text NOT NULL CHECK (creation_method IN ('FIRST_ADMIN_SETUP','ADMIN_SESSION')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((creation_method='FIRST_ADMIN_SETUP') = (created_by_admin_id IS NULL))
);
REVOKE ALL ON namma_devanga_matrimony.admin_setup_gate, namma_devanga_matrimony.admin_creation_history
  FROM PUBLIC, namma_devanga_app;

-- DBA-only one-time issuance. PostgreSQL 13+: two independently random UUIDs.
-- Only the digest is persisted. The private plaintext code is returned once.
CREATE FUNCTION namma_devanga_matrimony.issue_first_admin_setup_code()
RETURNS TABLE(setup_code text, valid_until timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog
AS $$
DECLARE v_code text; v_expiry timestamptz;
BEGIN
  PERFORM 1 FROM namma_devanga_matrimony.admin_setup_gate WHERE singleton FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM namma_devanga_matrimony.users WHERE role='ADMIN') THEN
    RAISE EXCEPTION 'An admin already exists; first-admin setup is unavailable.' USING ERRCODE='NC001';
  END IF;
  v_code := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
  v_expiry := clock_timestamp() + interval '24 hours';
  UPDATE namma_devanga_matrimony.admin_setup_gate SET code_digest=sha256(convert_to(v_code,'UTF8')),
    expires_at=v_expiry WHERE singleton;
  RETURN QUERY SELECT v_code,v_expiry;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.issue_first_admin_setup_code() FROM PUBLIC, namma_devanga_app;

-- No ability to directly INSERT an ADMIN or modify user roles is granted to the app.
CREATE FUNCTION namma_devanga_matrimony.create_web_admin(
  p_email text, p_password_hash text, p_setup_digest bytea,
  p_actor_id bigint, p_session_id uuid, p_environment text
) RETURNS TABLE(user_id bigint, email text, role text, account_status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog
AS $$
DECLARE v_digest bytea; v_expiry timestamptz; v_user_id bigint; v_method text;
BEGIN
  IF p_email IS NULL OR length(p_email)>254 OR length(p_email)=0 OR p_email<>lower(btrim(p_email))
    OR p_password_hash IS NULL OR p_password_hash !~ '^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{128}$'
    OR p_environment IS NULL OR p_environment NOT IN ('development','test','production') THEN
    RAISE EXCEPTION 'Invalid input' USING ERRCODE='NC002';
  END IF;
  IF p_actor_id IS NULL AND p_session_id IS NULL THEN
    -- Serialize first-admin creation, even across server processes.
    SELECT g.code_digest,g.expires_at INTO v_digest,v_expiry
      FROM namma_devanga_matrimony.admin_setup_gate g WHERE g.singleton FOR UPDATE;
    IF NOT FOUND OR v_digest IS NULL OR p_setup_digest IS NULL OR octet_length(p_setup_digest)<>32
      OR v_expiry<=clock_timestamp() OR v_digest<>p_setup_digest
      OR EXISTS (SELECT 1 FROM namma_devanga_matrimony.users u WHERE u.role='ADMIN') THEN
      RAISE EXCEPTION 'First-admin setup unavailable or code invalid' USING ERRCODE='NC001';
    END IF;
    v_method := 'FIRST_ADMIN_SETUP';
  ELSE
    IF p_actor_id IS NULL OR p_session_id IS NULL OR p_setup_digest IS NOT NULL THEN
      RAISE EXCEPTION 'Administrator session required' USING ERRCODE='NC003';
    END IF;
    -- Recheck authorization inside the privileged write. The server separately
    -- requires a validated admin access JWT and password_only configuration.
    PERFORM 1 FROM namma_devanga_matrimony.auth_sessions s
      JOIN namma_devanga_matrimony.users u ON u.user_id=s.user_id
      WHERE s.session_id=p_session_id AND s.user_id=p_actor_id AND s.environment=p_environment
        AND s.role_at_login='ADMIN' AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp()
        AND s.mfa_verified_at IS NULL AND u.role='ADMIN' AND u.account_status='ACTIVE'
      FOR UPDATE OF s,u;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Administrator session required' USING ERRCODE='NC003';
    END IF;
    v_method := 'ADMIN_SESSION';
  END IF;

  INSERT INTO namma_devanga_matrimony.users AS u(email,password_hash,role,account_status)
    VALUES (p_email,p_password_hash,'ADMIN','ACTIVE') RETURNING u.user_id INTO v_user_id;
  INSERT INTO namma_devanga_matrimony.admin_creation_history(admin_user_id,created_by_admin_id,creation_method)
    VALUES(v_user_id,p_actor_id,v_method);
  IF v_method='FIRST_ADMIN_SETUP' THEN
    UPDATE namma_devanga_matrimony.admin_setup_gate SET code_digest=NULL,expires_at=NULL WHERE singleton;
  END IF;
  RETURN QUERY SELECT u.user_id,u.email::text,u.role::text,u.account_status::text
    FROM namma_devanga_matrimony.users u WHERE u.user_id=v_user_id;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.create_web_admin(text,text,bytea,bigint,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.create_web_admin(text,text,bytea,bigint,uuid,text) TO namma_devanga_app;
COMMIT;
