-- 001: Community-specific caste master table. Run once.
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

CREATE TABLE namma_devanga_matrimony.castes (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code varchar(150) NOT NULL CHECK (code ~ '^[A-Z][A-Z0-9_]*$'),
    name varchar(180) NOT NULL CHECK (btrim(name) = name AND name <> ''),
    sort_order integer NOT NULL CHECK (sort_order >= 1),
    is_active boolean NOT NULL DEFAULT true,
    requires_other boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (code),
    UNIQUE (name)
);

GRANT SELECT ON namma_devanga_matrimony.castes TO namma_devanga_app;

COMMIT;
