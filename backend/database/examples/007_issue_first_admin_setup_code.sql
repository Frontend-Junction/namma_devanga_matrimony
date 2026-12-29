-- Execute this SINGLE query as postgres/DB owner in pgAdmin (namma_matrimony).
-- Copy the setup_code privately from Data Output. Do not share it or commit it.
-- This does NOT create an admin; it authorizes the first web creation for 24 hours.
-- Issuing again invalidates the previous code; cannot issue if an admin exists.
SELECT * FROM namma_devanga_matrimony.issue_first_admin_setup_code();
