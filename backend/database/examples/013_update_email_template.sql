-- Example: execute as database owner in DEVELOPMENT first.
-- Transaction can be previewed after commit with --db. Edit actual values as needed.
BEGIN;
UPDATE namma_devanga_matrimony.email_templates
SET subject='Congratulations! Welcome to Namma Devanga Matrimony',
    heading='Your matrimony profile is approved',
    body=$copy$Dear {{name}},

Welcome to our community! We are delighted to confirm your profile has been approved. Sign in to begin your journey towards finding a meaningful connection.$copy$,
    action_label='Login now'
WHERE event_code='PROFILE_APPROVED';
COMMIT;
SELECT event_code,subject,heading,version,updated_at FROM namma_devanga_matrimony.email_templates WHERE event_code='PROFILE_APPROVED';
-- Version and updated_at advance automatically. Do NOT insert/delete event
-- codes, put URLs in template copy, or include card/bank data or credentials.
