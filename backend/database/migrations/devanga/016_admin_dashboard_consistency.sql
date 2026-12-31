-- Apply once as DBA connected to namma_matrimony, after migration 015.
-- Stop API/workers first and back up. No account, plan or payment changes.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'namma_matrimony' OR
    to_regclass('namma_devanga_matrimony.contact_enquiries') IS NULL OR
    to_regclass('namma_devanga_matrimony.admin_creation_history') IS NULL OR
    to_regclass('namma_devanga_matrimony.operations_dashboard_snapshots') IS NULL THEN
   RAISE EXCEPTION 'Complete the existing admin, contact and operations migrations first.';
 END IF;
 IF to_regclass('namma_devanga_matrimony.admin_profile_count_shards') IS NOT NULL THEN
   RAISE EXCEPTION 'Migration 016 already installed. Run the verification SQL instead.';
 END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;
-- Serialize one-time backfill with all registration and review writes.
LOCK TABLE namma_devanga_matrimony.member_profiles,
 namma_devanga_matrimony.profile_review_history,
 namma_devanga_matrimony.admin_creation_history,
 namma_devanga_matrimony.contact_enquiries IN SHARE ROW EXCLUSIVE MODE;

-- 32 small counter rows avoid scanning every profile each time admin opens
-- the overview/list and reduce contention between unrelated profile writes.
CREATE TABLE namma_devanga_matrimony.admin_profile_count_shards (
 shard integer PRIMARY KEY CHECK(shard BETWEEN 0 AND 31),
 pending bigint NOT NULL DEFAULT 0 CHECK(pending>=0),
 approved bigint NOT NULL DEFAULT 0 CHECK(approved>=0),
 rejected bigint NOT NULL DEFAULT 0 CHECK(rejected>=0)
);
INSERT INTO namma_devanga_matrimony.admin_profile_count_shards(shard,pending,approved,rejected)
 SELECT s.shard,coalesce(p.pending,0),coalesce(p.approved,0),coalesce(p.rejected,0)
 FROM generate_series(0,31) s(shard)
 LEFT JOIN (
  SELECT (profile_id%32)::integer AS shard,
   count(*) FILTER(WHERE approval_status='PENDING') AS pending,
   count(*) FILTER(WHERE approval_status='APPROVED') AS approved,
   count(*) FILTER(WHERE approval_status='REJECTED') AS rejected
  FROM namma_devanga_matrimony.member_profiles GROUP BY 1
 ) p USING(shard);
CREATE FUNCTION namma_devanga_matrimony.maintain_admin_profile_counts()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_shard integer; v_old text; v_new text;
BEGIN
 IF TG_OP <> 'INSERT' THEN v_shard:=(OLD.profile_id%32)::integer; v_old:=OLD.approval_status; END IF;
 IF TG_OP <> 'DELETE' THEN v_shard:=(NEW.profile_id%32)::integer; v_new:=NEW.approval_status; END IF;
 IF v_old IS DISTINCT FROM v_new THEN
  UPDATE namma_devanga_matrimony.admin_profile_count_shards
  SET pending=pending+CASE WHEN v_new='PENDING' THEN 1 ELSE 0 END-CASE WHEN v_old='PENDING' THEN 1 ELSE 0 END,
      approved=approved+CASE WHEN v_new='APPROVED' THEN 1 ELSE 0 END-CASE WHEN v_old='APPROVED' THEN 1 ELSE 0 END,
      rejected=rejected+CASE WHEN v_new='REJECTED' THEN 1 ELSE 0 END-CASE WHEN v_old='REJECTED' THEN 1 ELSE 0 END
  WHERE shard=v_shard;
  IF NOT FOUND THEN RAISE EXCEPTION 'Admin profile counter shard missing'; END IF;
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER admin_profile_counts_change
 AFTER INSERT OR DELETE OR UPDATE OF approval_status ON namma_devanga_matrimony.member_profiles
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.maintain_admin_profile_counts();
CREATE FUNCTION namma_devanga_matrimony.reset_admin_profile_counts()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE namma_devanga_matrimony.admin_profile_count_shards SET pending=0,approved=0,rejected=0;
 RETURN NULL;
END $$;
CREATE TRIGGER admin_profile_counts_truncate
 AFTER TRUNCATE ON namma_devanga_matrimony.member_profiles FOR EACH STATEMENT
 EXECUTE FUNCTION namma_devanga_matrimony.reset_admin_profile_counts();
CREATE VIEW namma_devanga_matrimony.admin_profile_totals AS
 SELECT sum(pending+approved+rejected)::bigint AS total,
 sum(pending)::bigint AS pending,sum(approved)::bigint AS approved,sum(rejected)::bigint AS rejected
 FROM namma_devanga_matrimony.admin_profile_count_shards;
REVOKE ALL ON namma_devanga_matrimony.admin_profile_count_shards,namma_devanga_matrimony.admin_profile_totals FROM PUBLIC,namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.admin_profile_totals TO namma_devanga_app;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.maintain_admin_profile_counts(),namma_devanga_matrimony.reset_admin_profile_counts() FROM PUBLIC,namma_devanga_app;
CREATE INDEX admin_profile_created_idx ON namma_devanga_matrimony.member_profiles(created_at DESC,profile_id DESC);
CREATE INDEX admin_profile_status_created_idx ON namma_devanga_matrimony.member_profiles(approval_status,created_at DESC,profile_id DESC);

-- Extend the existing append-only operational audit stream. Historical actions
-- are backfilled once; subsequent writes are logged transactionally.
ALTER TABLE namma_devanga_matrimony.membership_operations_audit
 DROP CONSTRAINT membership_operations_audit_action_check;
ALTER TABLE namma_devanga_matrimony.membership_operations_audit
 ADD CONSTRAINT membership_operations_audit_action_check CHECK(action IN
 ('PLAN_UPDATE','CLOSURE_REVIEW','MEMBER_STATUS','PROFILE_REVIEW','ADMIN_CREATED','ENQUIRY_RESOLVED'));
INSERT INTO namma_devanga_matrimony.membership_operations_audit(admin_user_id,action,reference,details,created_at)
 SELECT h.admin_user_id,'PROFILE_REVIEW',p.matrimony_id,
 jsonb_build_object('reviewId',h.review_id::text,'previousStatus',h.previous_status,'newStatus',h.new_status),h.reviewed_at
 FROM namma_devanga_matrimony.profile_review_history h JOIN namma_devanga_matrimony.member_profiles p USING(profile_id)
 UNION ALL
 SELECT h.created_by_admin_id,'ADMIN_CREATED',h.admin_user_id::text,jsonb_build_object('method',h.creation_method),h.created_at
 FROM namma_devanga_matrimony.admin_creation_history h WHERE h.created_by_admin_id IS NOT NULL
 UNION ALL
 SELECT c.resolved_by,'ENQUIRY_RESOLVED',c.enquiry_id::text,jsonb_build_object('status','RESOLVED'),c.resolved_at
 FROM namma_devanga_matrimony.contact_enquiries c WHERE c.status='RESOLVED'
 ORDER BY 5;
CREATE FUNCTION namma_devanga_matrimony.audit_admin_dashboard_action()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_TABLE_NAME='profile_review_history' THEN
  INSERT INTO namma_devanga_matrimony.membership_operations_audit(admin_user_id,action,reference,details,created_at)
  SELECT NEW.admin_user_id,'PROFILE_REVIEW',p.matrimony_id,
    jsonb_build_object('reviewId',NEW.review_id::text,'previousStatus',NEW.previous_status,'newStatus',NEW.new_status),NEW.reviewed_at
  FROM namma_devanga_matrimony.member_profiles p WHERE p.profile_id=NEW.profile_id;
 ELSIF TG_TABLE_NAME='admin_creation_history' THEN
  IF NEW.created_by_admin_id IS NOT NULL THEN
   INSERT INTO namma_devanga_matrimony.membership_operations_audit(admin_user_id,action,reference,details,created_at)
    VALUES(NEW.created_by_admin_id,'ADMIN_CREATED',NEW.admin_user_id::text,jsonb_build_object('method',NEW.creation_method),NEW.created_at);
  END IF;
 ELSIF TG_TABLE_NAME='contact_enquiries' THEN
  IF OLD.status='NEW' AND NEW.status='RESOLVED' THEN
   INSERT INTO namma_devanga_matrimony.membership_operations_audit(admin_user_id,action,reference,details,created_at)
    VALUES(NEW.resolved_by,'ENQUIRY_RESOLVED',NEW.enquiry_id::text,jsonb_build_object('status','RESOLVED'),NEW.resolved_at);
  END IF;
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER admin_audit_review AFTER INSERT ON namma_devanga_matrimony.profile_review_history
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.audit_admin_dashboard_action();
CREATE TRIGGER admin_audit_creation AFTER INSERT ON namma_devanga_matrimony.admin_creation_history
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.audit_admin_dashboard_action();
CREATE TRIGGER admin_audit_enquiry AFTER UPDATE OF status ON namma_devanga_matrimony.contact_enquiries
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.audit_admin_dashboard_action();
REVOKE ALL ON FUNCTION namma_devanga_matrimony.audit_admin_dashboard_action() FROM PUBLIC,namma_devanga_app;
-- Order detail already authorizes the admin and checks the payment environment.
-- The existing app role lacked SELECT on settlement records. Grant exactly
-- the fields projected by that read-only query, not write/worker privileges.
GRANT SELECT(order_id,settlement_id,provider_payment_id,settlement_utr,status,
 gross_paise,fee_paise,fee_tax_paise,net_paise,updated_at)
 ON namma_devanga_matrimony.payment_settlements TO namma_devanga_app;
-- Keep the existing scheduled refresh and lock; avoid rescanning profiles.
CREATE OR REPLACE FUNCTION namma_devanga_matrimony.refresh_operations_dashboard(p_environment text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_at timestamptz:=statement_timestamp(); v_metrics jsonb;
BEGIN
 IF p_environment IS NULL OR p_environment NOT IN ('test','live') THEN RAISE EXCEPTION 'Invalid environment' USING ERRCODE='NL001'; END IF;
 IF NOT pg_try_advisory_xact_lock(83412012,1) THEN RETURN false; END IF;
 SELECT jsonb_build_object(
  'profiles',(SELECT jsonb_build_object('total',total,'pending',pending,'approved',approved,'rejected',rejected) FROM namma_devanga_matrimony.admin_profile_totals),
  'subscriptions',(SELECT jsonb_build_object('active',count(*) FILTER(WHERE s.status='ACTIVE' AND s.starts_at<=v_at AND (s.ends_at IS NULL OR s.ends_at>v_at)),
    'expiringNext7Days',count(*) FILTER(WHERE s.status='ACTIVE' AND s.ends_at>v_at AND s.ends_at<=v_at+interval '168 hours'))
    FROM namma_devanga_matrimony.member_subscriptions s),
  'payments',(SELECT jsonb_build_object('queued',count(*) FILTER(WHERE status='QUEUED'),'pending',count(*) FILTER(WHERE status='PENDING'),
    'review',count(*) FILTER(WHERE status='REVIEW'),'paid',count(*) FILTER(WHERE status='PAID'),'refunded',count(*) FILTER(WHERE status='REFUNDED'))
    FROM namma_devanga_matrimony.payment_orders WHERE environment=p_environment),
  'suspendedMembers',(SELECT count(*) FROM namma_devanga_matrimony.users WHERE role='MEMBER' AND account_status='SUSPENDED'),
  'pendingClosures',(SELECT count(*) FROM namma_devanga_matrimony.membership_closure_requests WHERE status='PENDING'),
  'dueLifecycleJobs',(SELECT count(*) FROM namma_devanga_matrimony.membership_lifecycle_jobs WHERE completed_at IS NULL AND due_at<=v_at)
 ) INTO v_metrics;
 INSERT INTO namma_devanga_matrimony.operations_dashboard_snapshots(payment_environment,calculated_at,metrics)
 VALUES(p_environment,v_at,v_metrics)
 ON CONFLICT(payment_environment) DO UPDATE SET calculated_at=EXCLUDED.calculated_at,metrics=EXCLUDED.metrics;
 RETURN true;
END $$;

COMMIT;
