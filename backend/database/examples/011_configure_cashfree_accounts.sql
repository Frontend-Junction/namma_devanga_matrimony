-- Run manually as DBA in namma_matrimony after 011 migration.
-- Edit labels/merchant_reference with actual non-secret dashboard MID (if desired).
-- One Cashfree account per code. API App ID and secret NEVER go into SQL.
-- Uncomment ONLY the relevant block after completing onboarding.
/*
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
INSERT INTO namma_devanga_matrimony.payment_gateway_accounts
 (account_code,display_name,provider_code,environment,merchant_reference,is_enabled,is_primary)
VALUES ('ACCOUNT_A_TEST','Cashfree sandbox A','CASHFREE','test',NULL,true,false)
ON CONFLICT(account_code) DO NOTHING;
SELECT namma_devanga_matrimony.set_primary_payment_account('test','ACCOUNT_A_TEST');
COMMIT;
*/
/*
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
INSERT INTO namma_devanga_matrimony.payment_gateway_accounts
 (account_code,display_name,provider_code,environment,merchant_reference,is_enabled,is_primary)
VALUES ('ACCOUNT_B_TEST','Cashfree sandbox B','CASHFREE','test',NULL,true,false)
ON CONFLICT(account_code) DO NOTHING;
SELECT namma_devanga_matrimony.set_primary_payment_account('test','ACCOUNT_B_TEST');
COMMIT;
*/
-- After KYC and real account configuration in an isolated LIVE database only:
/*
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
INSERT INTO namma_devanga_matrimony.payment_gateway_accounts
 (account_code,display_name,provider_code,environment,merchant_reference,is_enabled,is_primary)
VALUES ('ACCOUNT_A_LIVE','Cashfree live A','CASHFREE','live',NULL,true,false)
ON CONFLICT(account_code) DO NOTHING;
SELECT namma_devanga_matrimony.set_primary_payment_account('live','ACCOUNT_A_LIVE');
COMMIT;
*/
-- Later, switch to pre-onboarded enabled account B without deployment:
/*
BEGIN;
SET LOCAL ROLE namma_devanga_owner;
SELECT namma_devanga_matrimony.set_primary_payment_account('live','ACCOUNT_B_LIVE');
COMMIT;
*/
SELECT account_code,provider_code,environment,merchant_reference,is_enabled,is_primary
FROM namma_devanga_matrimony.payment_gateway_accounts ORDER BY environment,account_code;
SELECT * FROM namma_devanga_matrimony.payment_method_settings;
-- UPI + credit/debit cards are enabled by default. To disable cards:
-- UPDATE namma_devanga_matrimony.payment_method_settings SET cards_enabled=false WHERE environment='live';
