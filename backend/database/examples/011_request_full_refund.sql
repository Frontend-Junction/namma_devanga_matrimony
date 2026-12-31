-- DBA only; inspect before requesting. Never trust a member screenshot.
-- Refunds are REAL in live mode. Check the original payment and refund history
-- in Cashfree Dashboard, confirm no external or partial refunds, verify policy,
-- and obtain second-person approval for live refund.
SELECT o.order_id,o.plan_name,o.amount_paise,o.status,o.environment,t.provider_payment_id,t.captured,t.status AS payment_status
 FROM namma_devanga_matrimony.payment_orders o JOIN namma_devanga_matrimony.payment_transactions t USING(order_id)
 WHERE o.status IN ('PAID','REVIEW') AND t.status='SUCCESS';
-- After confirmation, replace order ID and reason; uncomment. Keep original request id.
-- gen_random_uuid() is built in to supported PostgreSQL versions.
/*
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
SELECT namma_devanga_matrimony.request_payment_refund(
 'ndm_REPLACE_WITH_ORDER_ID',
 'ndr_'||replace(gen_random_uuid()::text,'-',''),
 gen_random_uuid(),
 'Approved full refund');
COMMIT;
*/
-- Keep PAYMENT_REFUNDS_ENABLED=false until operator explicitly enables gateway refund dispatch.
SELECT order_id,refund_id,amount_paise,status,provider_refund_id,refund_arn,updated_at
 FROM namma_devanga_matrimony.payment_refunds ORDER BY requested_at DESC;
