-- Read-only verification after migration 016. Run in pgAdmin as DBA.
-- No approval, payment, send, or account change is made.
BEGIN;
SELECT current_database() AS database_name;
SELECT p.total,p.pending,p.approved,p.rejected,
 p.total=a.total AND p.pending=a.pending AND p.approved=a.approved AND p.rejected=a.rejected AS counts_match
FROM namma_devanga_matrimony.admin_profile_totals p
CROSS JOIN (
 SELECT count(*) AS total,count(*) FILTER(WHERE approval_status='PENDING') AS pending,
 count(*) FILTER(WHERE approval_status='APPROVED') AS approved,
 count(*) FILTER(WHERE approval_status='REJECTED') AS rejected
 FROM namma_devanga_matrimony.member_profiles
) a;
SELECT payment_environment,calculated_at FROM namma_devanga_matrimony.operations_dashboard_snapshots ORDER BY 1;
SELECT action,count(*) AS records FROM namma_devanga_matrimony.membership_operations_audit GROUP BY action ORDER BY action;
SELECT has_column_privilege('namma_devanga_app','namma_devanga_matrimony.payment_settlements','net_paise','SELECT') AS settlement_read,
 NOT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.payment_settlements','UPDATE') AS no_settlement_update;
-- PREPARE only: validates inferred types, does NOT execute the INSERT.
PREPARE admin_notification_type_check AS
 INSERT INTO namma_devanga_matrimony.email_notification_queue(recipient,event_type,event_id,interest_day)
 VALUES ($1,$2::varchar,$3,CASE WHEN $2::varchar='INTEREST_RECEIVED'
 THEN (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date ELSE NULL END)
 ON CONFLICT DO NOTHING RETURNING notification_id;
SELECT name,parameter_types FROM pg_prepared_statements WHERE name='admin_notification_type_check';
DEALLOCATE admin_notification_type_check;
ROLLBACK;
