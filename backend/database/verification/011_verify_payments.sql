-- Read-only; run as DBA in namma_matrimony.
SELECT current_database(), current_schema();
SELECT name,to_regclass('namma_devanga_matrimony.'||name) IS NOT NULL AS installed FROM unnest(ARRAY[
 'payment_gateway_accounts','payment_method_settings','payment_orders','payment_transactions',
 'payment_webhook_events','payment_refunds','payment_settlements','payment_audit_logs',
 'membership_plans','member_subscriptions','member_contact_unlocks']) AS x(name);
SELECT environment,upi_enabled,cards_enabled FROM namma_devanga_matrimony.payment_method_settings;
SELECT environment,count(*) FILTER (WHERE is_primary) AS primary_count FROM namma_devanga_matrimony.payment_gateway_accounts GROUP BY environment;
SELECT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.payment_gateway_accounts','UPDATE') AS app_can_edit_receivers,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.member_subscriptions','INSERT') AS app_can_insert_subscription_directly,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.payment_refunds','INSERT') AS app_can_request_refund_directly;
-- Three privilege checks should be FALSE.
SELECT environment,status,count(*) FROM namma_devanga_matrimony.payment_orders GROUP BY environment,status;
SELECT order_id,plan_name,amount_paise,status,subscription_id,last_issue,created_at FROM namma_devanga_matrimony.payment_orders ORDER BY created_at DESC LIMIT 20;
SELECT order_id,provider_payment_id,status,amount_paise,method,bank_reference FROM namma_devanga_matrimony.payment_transactions ORDER BY updated_at DESC LIMIT 20;
SELECT order_id,status,settlement_utr,gross_paise,fee_paise,fee_tax_paise,net_paise FROM namma_devanga_matrimony.payment_settlements ORDER BY updated_at DESC LIMIT 20;
SELECT has_function_privilege('namma_devanga_app','namma_devanga_matrimony.fulfill_payment_order(text)','EXECUTE') AS http_can_activate,
 has_column_privilege('namma_devanga_app','namma_devanga_matrimony.payment_orders','status','UPDATE') AS http_can_mark_paid,
 has_function_privilege('namma_devanga_payment_worker','namma_devanga_matrimony.fulfill_payment_order(text)','EXECUTE') AS worker_can_activate,
 has_table_privilege('namma_devanga_payment_worker','namma_devanga_matrimony.payment_gateway_accounts','UPDATE') AS worker_can_switch_receivers;
-- Expected false, false, true, false.
