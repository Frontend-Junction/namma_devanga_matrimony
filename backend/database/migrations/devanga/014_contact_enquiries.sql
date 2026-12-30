-- Additive frontend-integration migration. Apply as DBA, in namma_matrimony.
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'namma_matrimony' OR
    to_regclass('namma_devanga_matrimony.email_templates') IS NULL OR
    to_regprocedure('namma_devanga_matrimony.lock_operations_admin(bigint,uuid,text,boolean)') IS NULL THEN
  RAISE EXCEPTION 'Complete Batch 12 and Batch 13 first.';
 END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;
CREATE TABLE namma_devanga_matrimony.contact_enquiries (
 enquiry_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 full_name varchar(100) NOT NULL CHECK(length(btrim(full_name)) BETWEEN 2 AND 100),
 email varchar(254) NOT NULL CHECK(email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 mobile varchar(13) NOT NULL CHECK(mobile ~ '^\+91[6-9][0-9]{9}$'),
 enquiry_type text NOT NULL CHECK(enquiry_type IN ('registration','biodata','profile','verification','login','technical','feedback','other')),
 message varchar(1000) NOT NULL CHECK(length(btrim(message)) BETWEEN 10 AND 1000),
 consent_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 status text NOT NULL DEFAULT 'NEW' CHECK(status IN ('NEW','RESOLVED')),
 resolved_by bigint REFERENCES namma_devanga_matrimony.users(user_id) ON DELETE RESTRICT,
 resolved_at timestamptz,
 CHECK((status='NEW' AND resolved_by IS NULL AND resolved_at IS NULL) OR
       (status='RESOLVED' AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL))
);
CREATE INDEX contact_enquiry_status_idx ON namma_devanga_matrimony.contact_enquiries(status,enquiry_id DESC);
REVOKE ALL ON TABLE namma_devanga_matrimony.contact_enquiries FROM PUBLIC,namma_devanga_app;
CREATE FUNCTION namma_devanga_matrimony.submit_contact_enquiry(p_name text,p_email text,p_mobile text,p_type text,p_message text)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_id bigint;
BEGIN
 INSERT INTO namma_devanga_matrimony.contact_enquiries(full_name,email,mobile,enquiry_type,message)
 VALUES(p_name,p_email,p_mobile,p_type,p_message) RETURNING enquiry_id INTO v_id;
 RETURN v_id;
END $$;
CREATE FUNCTION namma_devanga_matrimony.list_contact_enquiries(p_admin bigint,p_session uuid,p_environment text,p_mfa boolean,p_status text,p_before bigint,p_limit integer)
RETURNS TABLE(enquiry_id bigint,full_name varchar,email varchar,mobile varchar,enquiry_type text,message varchar,consent_at timestamptz,status text,resolved_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 PERFORM namma_devanga_matrimony.lock_operations_admin(p_admin,p_session,p_environment,p_mfa);
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 51 OR (p_status IS NOT NULL AND p_status NOT IN ('NEW','RESOLVED')) THEN
  RAISE EXCEPTION 'Invalid list parameters' USING ERRCODE='22023';
 END IF;
 RETURN QUERY SELECT c.enquiry_id,c.full_name,c.email,c.mobile,c.enquiry_type,c.message,c.consent_at,c.status,c.resolved_at
 FROM namma_devanga_matrimony.contact_enquiries c
 WHERE (p_status IS NULL OR c.status=p_status) AND (p_before IS NULL OR c.enquiry_id<p_before)
 ORDER BY c.enquiry_id DESC LIMIT p_limit;
END $$;
CREATE FUNCTION namma_devanga_matrimony.resolve_contact_enquiry(p_admin bigint,p_session uuid,p_environment text,p_mfa boolean,p_id bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 PERFORM namma_devanga_matrimony.lock_operations_admin(p_admin,p_session,p_environment,p_mfa);
 UPDATE namma_devanga_matrimony.contact_enquiries SET status='RESOLVED',resolved_by=p_admin,resolved_at=clock_timestamp()
 WHERE enquiry_id=p_id AND status='NEW';
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.submit_contact_enquiry(text,text,text,text,text),
 namma_devanga_matrimony.list_contact_enquiries(bigint,uuid,text,boolean,text,bigint,integer),
 namma_devanga_matrimony.resolve_contact_enquiry(bigint,uuid,text,boolean,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.submit_contact_enquiry(text,text,text,text,text),
 namma_devanga_matrimony.list_contact_enquiries(bigint,uuid,text,boolean,text,bigint,integer),
 namma_devanga_matrimony.resolve_contact_enquiry(bigint,uuid,text,boolean,bigint) TO namma_devanga_app;
COMMIT;
