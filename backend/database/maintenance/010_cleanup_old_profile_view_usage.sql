-- OPTIONAL DBA maintenance, not migration. Keep at least 7 calendar days.
-- Membership quotas only use today's records. This is a bounded delete,
-- designed for regular off-peak scheduling. Run repeatedly if needed.
-- It does NOT delete member profiles, photos, subscriptions or interests.
-- Historical per-view analytics beyond retention are intentionally unavailable.
BEGIN;
WITH old AS (
 SELECT viewer_profile_id,view_date,target_profile_id
 FROM namma_devanga_matrimony.member_profile_daily_views
 WHERE view_date<(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-7
 ORDER BY view_date
 LIMIT 50000
)
DELETE FROM namma_devanga_matrimony.member_profile_daily_views v USING old o
WHERE v.viewer_profile_id=o.viewer_profile_id AND v.view_date=o.view_date AND v.target_profile_id=o.target_profile_id;
COMMIT;
