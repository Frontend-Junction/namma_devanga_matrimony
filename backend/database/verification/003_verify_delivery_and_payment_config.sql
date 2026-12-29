-- Run against namma_matrimony. Expect three table names, two true flags and two false flags.
SELECT table_name FROM information_schema.tables
WHERE table_schema='namma_devanga_matrimony' AND table_name IN
('delivery_attempts','email_notification_queue','payment_gateway_accounts') ORDER BY table_name;
SELECT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.delivery_attempts','INSERT') AS can_reserve_delivery,
       has_table_privilege('namma_devanga_app','namma_devanga_matrimony.payment_gateway_accounts','SELECT') AS can_read_accounts,
       has_table_privilege('namma_devanga_app','namma_devanga_matrimony.payment_gateway_accounts','UPDATE') AS can_change_accounts,
       has_function_privilege('namma_devanga_app','namma_devanga_matrimony.set_primary_payment_account(text,text)','EXECUTE') AS can_switch_primary;
