-- Run in namma_matrimony, as DBA; read-only verification.
SELECT current_database() AS database_name,
 to_regclass('namma_devanga_matrimony.membership_plans') IS NOT NULL AS plans,
 to_regclass('namma_devanga_matrimony.member_subscriptions') IS NOT NULL AS subscriptions,
 to_regclass('namma_devanga_matrimony.member_contact_unlocks') IS NOT NULL AS contact_unlocks,
 to_regclass('namma_devanga_matrimony.membership_plan_prices') IS NOT NULL AS pricing_view,
 to_regclass('namma_devanga_matrimony.member_profile_daily_views') IS NULL AS no_daily_profile_view_table,
 to_regprocedure('namma_devanga_matrimony.authorize_member_profile_view(bigint,uuid,text,text)') IS NULL AS no_profile_quota_function,
 to_regprocedure('namma_devanga_matrimony.check_member_interest_entitlement(bigint,timestamptz)') IS NULL AS no_interest_quota_function;

SELECT plan_code,display_name,payable_inr AS price_inr,validity_type,duration_months,contact_limit,
 relationship_manager,is_published,sort_order
FROM namma_devanga_matrimony.membership_plan_prices ORDER BY sort_order,plan_id;

SELECT count(*) FILTER(WHERE kind='PAID' AND is_published)=4 AS four_visible_cards,
 count(*) FILTER(WHERE kind='FREE' AND NOT is_published)=1 AS free_hidden,
 count(*) FILTER(WHERE plan_code='UNTIL_MARRIED' AND price_paise=299900)=1 AS till_marriage_price_configured
FROM namma_devanga_matrimony.membership_plans;

SELECT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.membership_plans','SELECT') AS app_can_read_plans,
 has_table_privilege('namma_devanga_app','namma_devanga_matrimony.membership_plan_prices','SELECT') AS app_can_read_effective_prices,
 NOT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.membership_plan_prices','INSERT,UPDATE,DELETE') AS price_view_read_only,
 NOT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.membership_plans','INSERT,UPDATE,DELETE') AS plan_writes_private,
 NOT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.member_subscriptions','INSERT,UPDATE,DELETE') AS subscription_writes_private,
 NOT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.member_contact_unlocks','INSERT,UPDATE,DELETE') AS unlock_writes_private,
 NOT has_column_privilege('namma_devanga_app','namma_devanga_matrimony.member_profiles','contact_sharing_enabled','UPDATE') AS direct_sharing_write_private,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.unlock_member_contact(bigint,uuid,text,text)','EXECUTE') AS guarded_unlock_available;

SELECT plan_code,contact_limit,subscription_id FROM namma_devanga_matrimony.effective_member_membership(0,CURRENT_TIMESTAMP);
SELECT count(*) AS subscription_rows FROM namma_devanga_matrimony.member_subscriptions;
SELECT count(*) AS contact_unlock_rows FROM namma_devanga_matrimony.member_contact_unlocks;
