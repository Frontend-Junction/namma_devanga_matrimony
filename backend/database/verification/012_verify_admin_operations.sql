-- Read-only verification in namma_matrimony. Run as postgres/DBA.
SELECT current_database() AS database_name,
 to_regclass('namma_devanga_matrimony.membership_lifecycle_jobs') IS NOT NULL AS lifecycle_jobs,
 to_regclass('namma_devanga_matrimony.relationship_managers') IS NULL AS no_manager_directory,
 to_regclass('namma_devanga_matrimony.subscription_manager_assignments') IS NULL AS no_manager_assignments,
 to_regclass('namma_devanga_matrimony.membership_closure_requests') IS NOT NULL AS closures,
 to_regclass('namma_devanga_matrimony.operations_dashboard_snapshots') IS NOT NULL AS dashboard,
 to_regclass('namma_devanga_matrimony.membership_operations_audit') IS NOT NULL AS audit;
SELECT plan_code,display_name,price_paise,price_paise::numeric/100 AS price_inr,
 contact_limit,relationship_manager,is_published,catalog_version
FROM namma_devanga_matrimony.membership_plans
WHERE kind='PAID' ORDER BY sort_order,plan_id;

-- All write/elevation columns should be false; guarded functions true.
SELECT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.membership_plans','UPDATE') AS unsafe_direct_plan_update,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_subscriptions','status','UPDATE') AS unsafe_direct_subscription_update,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.users','account_status','UPDATE') AS unsafe_direct_account_status_update,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.membership_operations_audit','UPDATE') AS unsafe_audit_update,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.fulfill_payment_order(text)','EXECUTE') AS unsafe_payment_fulfillment,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.complete_payment_refund(text)','EXECUTE') AS unsafe_refund_completion,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.process_membership_lifecycle_jobs(integer,text)','EXECUTE') AS lifecycle_allowed,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.set_member_operational_status(bigint,uuid,text,boolean,text,text,text,text)','EXECUTE') AS status_function_allowed;

SELECT event_type,outcome,count(*) AS jobs FROM namma_devanga_matrimony.membership_lifecycle_jobs GROUP BY event_type,outcome ORDER BY event_type,outcome;
SELECT payment_environment,calculated_at,metrics FROM namma_devanga_matrimony.operations_dashboard_snapshots;
SELECT event_type,status,count(*) AS notifications FROM namma_devanga_matrimony.email_notification_queue
WHERE event_id LIKE 'membership:%' GROUP BY event_type,status ORDER BY event_type,status;
