-- Read-only operational review queries. Use owner/DBA connection.
SELECT order_id,status,last_issue,created_at,next_check_at
FROM namma_devanga_matrimony.payment_orders
WHERE status='REVIEW' OR (status IN ('QUEUED','PENDING') AND expires_at<clock_timestamp())
ORDER BY created_at;
SELECT order_id,status,reason,provider_refund_id,requested_at FROM namma_devanga_matrimony.payment_refunds
WHERE status<>'SUCCESS' ORDER BY requested_at;
SELECT order_id,status,subscription_id,amount_paise,last_issue
FROM namma_devanga_matrimony.payment_orders
WHERE status='PAID' AND environment='live' AND NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.payment_settlements s
 WHERE s.order_id=payment_orders.order_id AND s.status='SUCCESS')
 AND created_at<clock_timestamp()-interval '3 days';
-- Recovery: after fixing credentials/provider availability, requeue only a specific
-- existing order for verification. Never change its account, currency or amount.
-- UPDATE namma_devanga_matrimony.payment_orders SET next_check_at=clock_timestamp() WHERE order_id='ndm_REPLACE';
-- If Cashfree explicitly confirms no remote order was ever created and no capture
-- or pending authorization exists, close the uncreated order (audit reference required):
-- SELECT namma_devanga_matrimony.close_uncreated_payment_order('ndm_REPLACE','Cashfree support case reference');
-- Do not use automatic refund for multiple captures, partial/external refunds, disputes,
-- pending debit or chargebacks. Reconcile in original merchant dashboard and consult support.
