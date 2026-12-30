-- ONLY in separate, private staging DB on a separate PostgreSQL instance.
-- Never run against public production! Obtain Cashfree approval of low-value
-- live purchase/refund first. Use a real, verified, approved adult pilot member.
-- Keep PAYMENT_LIVE_PUBLIC=false, PAYMENT_LIVE_PILOT_USER_ID set to that user's ID,
-- restrict access by network or authentication, and set PAYMENT_MAX_LIVE_PAISE=1000.
-- Configure a distinct ten-rupee test plan only if allowed by Cashfree.
/*
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
INSERT INTO namma_devanga_matrimony.membership_plans
 (plan_code,display_name,description,kind,price_paise,currency,validity_type,duration_months,contact_limit,relationship_manager,is_published,sort_order)
 VALUES('PRIVATE_PILOT','Private live verification','{"intro":"Internal live-payment verification only","highlights":[]}',
 'PAID',1000,'INR','MONTHS',1,0,false,true,999);
COMMIT;
*/
-- Use a different payer account/tester permitted by Cashfree. Real payment, fee and settlement.
-- Retain records for accounting. Disable/hide the test plan on completion:
-- UPDATE namma_devanga_matrimony.membership_plans SET is_published=false,updated_at=clock_timestamp() WHERE plan_code='PRIVATE_PILOT';
