-- Examples only. No real merchant or bank account created, and no charge.
-- Run as postgres, ONLY after obtaining and verifying actual gateway accounts.
-- Replace provider, codes, and merchant references with your actual information.
/*
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
INSERT INTO namma_devanga_matrimony.payment_gateway_accounts
 (account_code, display_name, provider_code, environment, merchant_reference, is_enabled)
VALUES
 ('ACCOUNT_A_TEST', 'Test merchant A', 'YOUR_GATEWAY', 'test', 'merchant-test-a', true),
 ('ACCOUNT_B_TEST', 'Test merchant B', 'YOUR_GATEWAY', 'test', 'merchant-test-b', true),
 ('ACCOUNT_A_LIVE', 'Merchant A', 'YOUR_GATEWAY', 'live', 'merchant-live-a', false),
 ('ACCOUNT_B_LIVE', 'Merchant B', 'YOUR_GATEWAY', 'live', 'merchant-live-b', false);
SELECT namma_devanga_matrimony.set_primary_payment_account('test','ACCOUNT_A_TEST');
COMMIT;
*/

-- View current selection (read-only).
SELECT account_code, display_name, provider_code, environment, is_enabled, is_primary
FROM namma_devanga_matrimony.payment_gateway_accounts ORDER BY environment,account_code;

-- Later: switch only NEW payment orders, after confirming both accounts' credentials.
/*
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
SELECT namma_devanga_matrimony.set_primary_payment_account('test','ACCOUNT_B_TEST');
COMMIT;
*/

-- To enable/switch actual live account, first confirm ownership/KYC, settlement
-- destination and live credentials have been configured in production secrets.
-- Never update the original account of an existing payment order.
/*
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
UPDATE namma_devanga_matrimony.payment_gateway_accounts SET is_enabled=true
 WHERE account_code='ACCOUNT_A_LIVE' AND environment='live';
SELECT namma_devanga_matrimony.set_primary_payment_account('live','ACCOUNT_A_LIVE');
COMMIT;
*/
