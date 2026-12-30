-- Run read-only in pgAdmin after migration; expected all booleans true, 12 templates.
SELECT current_database() AS database_name,
 to_regclass('namma_devanga_matrimony.email_templates') IS NOT NULL AS email_templates,
 to_regclass('namma_devanga_matrimony.email_interest_digest_runs') IS NOT NULL AS digest_runs,
 to_regclass('namma_devanga_matrimony.member_password_reset_requests') IS NOT NULL AS password_reset_requests,
 (SELECT count(*)=12 FROM namma_devanga_matrimony.email_templates) AS all_12_templates,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.email_templates','SELECT') AS app_can_read_templates,
 NOT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.email_templates','UPDATE') AS app_cannot_edit_templates,
 NOT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.member_password_reset_requests','SELECT') AS app_cannot_read_reset_tokens,
 NOT has_column_privilege('namma_devanga_app','namma_devanga_matrimony.users','password_hash','UPDATE') AS app_cannot_directly_change_password,
 EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='queue_confirmed_refund_email' AND NOT tgisinternal
   AND tgrelid='namma_devanga_matrimony.payment_orders'::regclass) AS confirmed_refund_trigger;
SELECT event_code,subject,action_label,version,updated_at FROM namma_devanga_matrimony.email_templates ORDER BY event_code;
-- Operational counters; no email addresses or credentials displayed.
SELECT event_type,status,count(*) FROM namma_devanga_matrimony.email_notification_queue GROUP BY event_type,status ORDER BY event_type,status;
