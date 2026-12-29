-- 001: Shared dropdown master tables. Run once.
-- Run as the administrator in namma_matrimony, after Batch 3.
BEGIN;
DO $$
BEGIN
    IF current_database() <> 'namma_matrimony' THEN
        RAISE EXCEPTION 'Connect to namma_matrimony before running this file.';
    END IF;
END;
$$;
SET LOCAL ROLE namma_shared_owner;

CREATE TABLE shared.profile_created_by (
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

CREATE TABLE shared.genders (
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

CREATE TABLE shared.marital_statuses (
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

CREATE TABLE shared.physical_statuses (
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

CREATE TABLE shared.languages (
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

CREATE TABLE shared.rashis (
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

CREATE TABLE shared.nakshatras (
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

CREATE TABLE shared.kuja_dosham_options (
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

CREATE TABLE shared.eating_habits (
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

CREATE TABLE shared.smoking_habits (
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

CREATE TABLE shared.drinking_habits (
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

CREATE TABLE shared.weight_units (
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

CREATE TABLE shared.employment_statuses (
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

CREATE TABLE shared.employment_sectors (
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

CREATE TABLE shared.income_ranges (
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

CREATE TABLE shared.family_types (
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

CREATE TABLE shared.age_options (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code varchar(150) NOT NULL CHECK (code ~ '^[A-Z][A-Z0-9_]*$'),
    name varchar(180) NOT NULL CHECK (btrim(name) = name AND name <> ''),
    sort_order integer NOT NULL CHECK (sort_order >= 1),
    is_active boolean NOT NULL DEFAULT true,
    requires_other boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    numeric_value integer UNIQUE NOT NULL,
    CHECK (code <> 'OTHER' AND numeric_value BETWEEN 18 AND 120 AND NOT requires_other),
    UNIQUE (code),
    UNIQUE (name)
);

CREATE TABLE shared.height_options (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code varchar(150) NOT NULL CHECK (code ~ '^[A-Z][A-Z0-9_]*$'),
    name varchar(180) NOT NULL CHECK (btrim(name) = name AND name <> ''),
    sort_order integer NOT NULL CHECK (sort_order >= 1),
    is_active boolean NOT NULL DEFAULT true,
    requires_other boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    numeric_value integer UNIQUE,
    CHECK ((code = 'OTHER' AND numeric_value IS NULL AND requires_other) OR (code <> 'OTHER' AND numeric_value IS NOT NULL AND numeric_value BETWEEN 48 AND 84 AND NOT requires_other)),
    UNIQUE (code),
    UNIQUE (name)
);

CREATE TABLE shared.sibling_counts (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code varchar(150) NOT NULL CHECK (code ~ '^[A-Z][A-Z0-9_]*$'),
    name varchar(180) NOT NULL CHECK (btrim(name) = name AND name <> ''),
    sort_order integer NOT NULL CHECK (sort_order >= 1),
    is_active boolean NOT NULL DEFAULT true,
    requires_other boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    numeric_value integer UNIQUE,
    CHECK ((code = 'OTHER' AND numeric_value IS NULL AND requires_other) OR (code <> 'OTHER' AND numeric_value IS NOT NULL AND numeric_value BETWEEN 0 AND 10 AND NOT requires_other)),
    UNIQUE (code),
    UNIQUE (name)
);

CREATE TABLE shared.married_sibling_counts (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code varchar(150) NOT NULL CHECK (code ~ '^[A-Z][A-Z0-9_]*$'),
    name varchar(180) NOT NULL CHECK (btrim(name) = name AND name <> ''),
    sort_order integer NOT NULL CHECK (sort_order >= 1),
    is_active boolean NOT NULL DEFAULT true,
    requires_other boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    numeric_value integer UNIQUE NOT NULL,
    CHECK (code <> 'OTHER' AND numeric_value BETWEEN 0 AND 99 AND NOT requires_other),
    UNIQUE (code),
    UNIQUE (name)
);

CREATE TABLE shared.qualifications (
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

CREATE TABLE shared.states (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code varchar(150) NOT NULL CHECK (code ~ '^[A-Z][A-Z0-9_]*$'),
    name varchar(180) NOT NULL CHECK (btrim(name) = name AND name <> ''),
    sort_order integer NOT NULL CHECK (sort_order >= 1),
    is_active boolean NOT NULL DEFAULT true,
    requires_other boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    kind varchar(20) NOT NULL CHECK (kind IN ('STATE', 'UNION_TERRITORY', 'OTHER')),
    CHECK ((code = 'OTHER') = (kind = 'OTHER')),
    UNIQUE (code),
    UNIQUE (name)
);

CREATE TABLE shared.districts (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code varchar(150) NOT NULL CHECK (code ~ '^[A-Z][A-Z0-9_]*$'),
    name varchar(180) NOT NULL CHECK (btrim(name) = name AND name <> ''),
    sort_order integer NOT NULL CHECK (sort_order >= 1),
    is_active boolean NOT NULL DEFAULT true,
    requires_other boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    state_id integer NOT NULL REFERENCES shared.states(id) ON DELETE RESTRICT,
    UNIQUE (state_id, code),
    UNIQUE (state_id, name)
);

CREATE TABLE shared.courses (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code varchar(150) NOT NULL CHECK (code ~ '^[A-Z][A-Z0-9_]*$'),
    name varchar(180) NOT NULL CHECK (btrim(name) = name AND name <> ''),
    sort_order integer NOT NULL CHECK (sort_order >= 1),
    is_active boolean NOT NULL DEFAULT true,
    requires_other boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    qualification_id integer NOT NULL REFERENCES shared.qualifications(id) ON DELETE RESTRICT,
    UNIQUE (qualification_id, code),
    UNIQUE (qualification_id, name)
);

CREATE INDEX districts_state_active_order_idx ON shared.districts (state_id, is_active, sort_order, id);
CREATE INDEX courses_qualification_active_order_idx ON shared.courses (qualification_id, is_active, sort_order, id);

COMMIT;
