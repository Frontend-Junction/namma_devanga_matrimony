-- OPTIONAL: use only in an isolated development DB as authorized DBA.
-- Stop all workers. No actual SMTP or gateway calls; all data changes roll back.
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
DO $$
DECLARE v_version bigint; v_new bigint; v_req uuid:=gen_random_uuid(); v_user bigint; v_email text;
 v_digest text:=encode(sha256(convert_to(v_req::text,'UTF8')),'hex');
 v_ok boolean; v_before text;
BEGIN
 IF (SELECT count(*) FROM namma_devanga_matrimony.email_templates)<>12 THEN RAISE EXCEPTION 'Expected 12 templates'; END IF;
 SELECT version INTO v_version FROM namma_devanga_matrimony.email_templates WHERE event_code='PROFILE_APPROVED';
 UPDATE namma_devanga_matrimony.email_templates SET subject='Temporary smoke test' WHERE event_code='PROFILE_APPROVED' RETURNING version INTO v_new;
 IF v_new<>v_version+1 THEN RAISE EXCEPTION 'Template version failed'; END IF;
 BEGIN
  UPDATE namma_devanga_matrimony.email_templates SET body='https://invalid.example.test' WHERE event_code='PROFILE_APPROVED';
  RAISE EXCEPTION 'Unsafe template unexpectedly accepted';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'Only plain text and {{name}} allowed; links are server-controlled' THEN RAISE; END IF;
 END;
 -- Optional member recovery check, no real addresses. All modifications roll back.
 SELECT u.user_id,u.email,u.password_hash INTO v_user,v_email,v_before
 FROM namma_devanga_matrimony.users u JOIN namma_devanga_matrimony.member_profiles p USING(user_id)
 WHERE u.email LIKE '%@example.test' AND u.email_verification_mode='DEV' AND u.mobile_verification_mode='DEV'
   AND u.role='MEMBER' AND u.account_status='ACTIVE' AND p.approval_status='APPROVED'
   AND NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_password_reset_requests r WHERE r.user_id=u.user_id AND r.requested_at>clock_timestamp()-interval '1 hour')
 ORDER BY u.user_id LIMIT 1;
 IF v_user IS NULL THEN RAISE NOTICE 'No eligible fictional member; reset smoke skipped.'; RETURN; END IF;
 PERFORM namma_devanga_matrimony.queue_member_password_reset(v_email,'development',v_req);
 UPDATE namma_devanga_matrimony.email_notification_queue SET status='SENDING',claimed_at=clock_timestamp()
  WHERE event_id='password-reset:'||v_req::text AND event_type='PASSWORD_RESET';
 SELECT namma_devanga_matrimony.issue_member_password_reset(v_req,v_email,'development',v_digest,15) INTO v_ok;
 IF NOT v_ok THEN RAISE EXCEPTION 'Reset issuance failed'; END IF;
 IF namma_devanga_matrimony.member_reset_token_valid(v_digest,'production') THEN RAISE EXCEPTION 'Environment isolation failed'; END IF;
 IF NOT namma_devanga_matrimony.member_reset_token_valid(v_digest,'development') THEN RAISE EXCEPTION 'Reset validation failed'; END IF;
 SELECT namma_devanga_matrimony.consume_member_password_reset(v_digest,'development','scrypt-v1$'||repeat('0',32)||'$'||repeat('0',128)) INTO v_ok;
 IF NOT v_ok OR namma_devanga_matrimony.member_reset_token_valid(v_digest,'development') THEN RAISE EXCEPTION 'Reset consumption failed'; END IF;
 IF namma_devanga_matrimony.consume_member_password_reset(v_digest,'development','scrypt-v1$'||repeat('0',32)||'$'||repeat('0',128)) THEN
  RAISE EXCEPTION 'Reset replay unexpectedly succeeded';
 END IF;
 IF EXISTS(SELECT 1 FROM namma_devanga_matrimony.auth_sessions WHERE user_id=v_user AND revoked_at IS NULL) THEN RAISE EXCEPTION 'Sessions not revoked'; END IF;
 RAISE NOTICE 'Template guards + reset single-use and session revocation passed; rolling back.';
END $$;
ROLLBACK;
