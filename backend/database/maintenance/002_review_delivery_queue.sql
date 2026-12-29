-- Read-only diagnostics. Run as database administrator.
SELECT channel,category,status,count(*) AS attempts
FROM namma_devanga_matrimony.delivery_attempts
WHERE reserved_at > clock_timestamp()-interval '24 hours'
GROUP BY channel,category,status ORDER BY channel,category,status;

SELECT status,event_type,count(*) AS notifications
FROM namma_devanga_matrimony.email_notification_queue GROUP BY status,event_type ORDER BY status,event_type;

-- Ambiguous sends: check provider dashboard before any manual requeue.
SELECT notification_id,event_type,claimed_at
FROM namma_devanga_matrimony.email_notification_queue
WHERE status='FAILED' OR (status='SENDING' AND claimed_at < clock_timestamp()-interval '10 minutes');
-- Do not automatically retry these: a network failure may have happened after acceptance.
