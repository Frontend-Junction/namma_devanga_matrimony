-- Run this single statement separately, connected to the postgres database.
-- Keep auto-commit enabled. Do not wrap it in BEGIN/COMMIT.
CREATE DATABASE namma_matrimony
  WITH TEMPLATE = template0
       ENCODING = 'UTF8';
