-- OPTIONAL owner-side catalog update (do not run unless you intend to change the offer).
-- Admin PUT endpoint supports the same changes with actor audit/optimistic version.
-- No existing subscriptions or reserved orders are modified.
-- BEGIN;
-- SET LOCAL ROLE namma_devanga_owner;
-- UPDATE namma_devanga_matrimony.membership_plans
-- SET price_paise=299900, -- INR 2,999; 100 paise = INR 1
--     description='{"intro":"Your journey, your pace. Find a lifelong companion within our Devanga community.","highlights":["No fixed calendar expiry"]}'::jsonb
-- WHERE plan_code='UNTIL_MARRIED';
-- COMMIT;
-- The trigger increments catalog_version and updates updated_at automatically.
SELECT plan_code,display_name,price_paise,price_paise::numeric/100 AS price_inr,catalog_version
FROM namma_devanga_matrimony.membership_plans WHERE kind='PAID' ORDER BY sort_order;
