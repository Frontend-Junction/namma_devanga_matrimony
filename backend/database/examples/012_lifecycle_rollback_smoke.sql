-- OPTIONAL integration smoke test. DEV DATABASE ONLY, all workers stopped.
-- Requires one previously approved fictional @example.test member with DEV
-- verification and no existing subscriptions or orders. If missing, stop;
-- do NOT substitute a real member. Do not run against production.
-- This creates a synthetic membership ONLY inside a rollback-only transaction;
-- it never calls Cashfree, never creates an order or sends email.
-- Identity sequences can advance even when a transaction rolls back.
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
DO $$
DECLARE v_profile bigint; v_email text; v_sub bigint; v_plan bigint;
 v_start timestamptz; v_end timestamptz; v_stats record; v_count bigint; v_status text;
BEGIN
 IF current_database()<>'namma_matrimony' THEN RAISE EXCEPTION 'Wrong database'; END IF;
 IF EXISTS(SELECT 1 FROM namma_devanga_matrimony.membership_lifecycle_jobs WHERE completed_at IS NULL AND due_at<=clock_timestamp()) THEN
   RAISE EXCEPTION 'Existing due jobs: run this only on an isolated dev DB with no due jobs.';
 END IF;
 SELECT p.profile_id,u.email INTO v_profile,v_email
 FROM namma_devanga_matrimony.member_profiles p
 JOIN namma_devanga_matrimony.users u USING(user_id)
 WHERE u.email LIKE '%@example.test' AND u.role='MEMBER' AND u.account_status='ACTIVE'
 AND u.email_verification_mode='DEV' AND u.mobile_verification_mode='DEV'
 AND p.approval_status='APPROVED'
 AND NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_subscriptions s WHERE s.profile_id=p.profile_id)
 AND NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.payment_orders o WHERE o.profile_id=p.profile_id)
 ORDER BY p.profile_id LIMIT 1 FOR UPDATE OF p,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Create an approved fictional @example.test member in dev first; never use real data.'; END IF;
 SELECT plan_id INTO v_plan FROM namma_devanga_matrimony.membership_plans WHERE plan_code='THREE_MONTHS';
 v_start:=((clock_timestamp() AT TIME ZONE 'Asia/Kolkata')-interval '3 months'-interval '1 hour') AT TIME ZONE 'Asia/Kolkata';
 v_end:=((v_start AT TIME ZONE 'Asia/Kolkata')+interval '3 months') AT TIME ZONE 'Asia/Kolkata';
 IF v_end>=clock_timestamp() OR v_end<clock_timestamp()-interval '168 hours' THEN RAISE EXCEPTION 'Unexpected test date range'; END IF;
 INSERT INTO namma_devanga_matrimony.member_subscriptions
 (profile_id,plan_id,plan_code_snapshot,plan_name_snapshot,price_paise_snapshot,validity_type_snapshot,duration_months_snapshot,
 contact_limit_snapshot,relationship_manager_snapshot,description_snapshot,activation_reference,starts_at,ends_at)
 VALUES(v_profile,v_plan,'THREE_MONTHS','Rollback-only test',89900,'MONTHS',3,50,false,'{}',
   'rollback-test:'||v_profile::text,v_start,v_end)
 RETURNING subscription_id INTO v_sub;
 SELECT count(*) INTO v_count FROM namma_devanga_matrimony.membership_lifecycle_jobs WHERE subscription_id=v_sub;
 IF v_count<>3 THEN RAISE EXCEPTION 'Expected three jobs, got %',v_count; END IF;
 SELECT * INTO v_stats FROM namma_devanga_matrimony.process_membership_lifecycle_jobs(10,'development');
 IF v_stats.processed<>3 OR v_stats.expired<>1 OR v_stats.queued<>1 OR v_stats.skipped<>2 THEN
  RAISE EXCEPTION 'Unexpected processing result: %',v_stats;
 END IF;
 SELECT status INTO v_status FROM namma_devanga_matrimony.member_subscriptions WHERE subscription_id=v_sub;
 IF v_status<>'EXPIRED' THEN RAISE EXCEPTION 'Expected expired term'; END IF;
 SELECT count(*) INTO v_count FROM namma_devanga_matrimony.email_notification_queue
 WHERE event_type='PLAN_EXPIRED' AND recipient=v_email AND event_id='membership:'||v_sub::text;
 IF v_count<>1 THEN RAISE EXCEPTION 'Expected one queued expiry event'; END IF;
 SELECT * INTO v_stats FROM namma_devanga_matrimony.process_membership_lifecycle_jobs(10,'development');
 IF v_stats.processed<>0 THEN RAISE EXCEPTION 'Expected zero repeated jobs'; END IF;
 RAISE NOTICE 'PASS: trigger, expiry transition, notification deduplication, stale reminder suppression.';
END $$;
ROLLBACK;
-- The synthetic membership and queued notification do not persist.
