-- Configuration examples only. Execute selected statements as DBA.
-- All stored currency amounts are integer INR paise. 100 paise = INR 1.
-- Read prices in INR rather than paise:
SELECT plan_code,display_name,payable_inr AS price_inr,validity_type,duration_months,
 contact_limit,relationship_manager,badge_text,description,is_published,sort_order
FROM namma_devanga_matrimony.membership_plan_prices ORDER BY sort_order,plan_id;

-- Change a price when required. Example INR 2999 = 299900 paise.
-- UPDATE namma_devanga_matrimony.membership_plans
-- SET price_paise=299900,updated_at=clock_timestamp()
-- WHERE plan_code='UNTIL_MARRIED';

-- Edit name, descriptions, benefits, validity and display configuration.
-- UPDATE namma_devanga_matrimony.membership_plans
-- SET display_name='Sangama Gold',description='{"intro":"Discover meaningful connections.","highlights":["At your own pace"]}'::jsonb,
-- contact_limit=50,validity_type='MONTHS',duration_months=3,relationship_manager=false,
-- badge_text=NULL,sort_order=10,is_published=true,updated_at=clock_timestamp()
-- WHERE plan_code='THREE_MONTHS';
-- Existing purchased subscription snapshots do not change with catalog edits.
