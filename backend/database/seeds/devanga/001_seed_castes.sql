-- 001: Devanga caste options. Safe to rerun.
-- Run as the administrator in namma_matrimony, after Batch 3.
BEGIN;
DO $$
BEGIN
    IF current_database() <> 'namma_matrimony' THEN
        RAISE EXCEPTION 'Connect to namma_matrimony before running this file.';
    END IF;
END;
$$;
SET LOCAL ROLE namma_devanga_owner;

INSERT INTO namma_devanga_matrimony.castes (code, name, sort_order, requires_other)
VALUES
    ('DEVANGA', 'Devanga', 1, false),
    ('NEKARA', 'Nekara', 2, false),
    ('OTHER', 'Other', 3, true)
ON CONFLICT (code) DO NOTHING;

COMMIT;
