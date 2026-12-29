-- Run after setting the application password and enabling login.
-- Connect to namma_matrimony as the administrator.

SELECT
  datname AS database_name,
  pg_encoding_to_char(encoding) AS encoding
FROM pg_database
WHERE datname = current_database();

SELECT
  nspname AS schema_name,
  pg_get_userbyid(nspowner) AS schema_owner
FROM pg_namespace
WHERE nspname IN ('shared', 'namma_devanga_matrimony')
ORDER BY nspname;

SELECT
  rolname AS role_name,
  rolcanlogin AS can_login,
  rolsuper AS is_superuser,
  rolcreatedb AS can_create_database,
  rolcreaterole AS can_create_role,
  rolbypassrls AS can_bypass_rls
FROM pg_roles
WHERE rolname IN (
  'namma_shared_owner',
  'namma_devanga_owner',
  'namma_devanga_app'
)
ORDER BY rolname;

WITH checks(check_name, actual, expected) AS (
  VALUES
    ('Connect to database',
      has_database_privilege('namma_devanga_app', 'namma_matrimony', 'CONNECT'), true),
    ('Create schema in database',
      has_database_privilege('namma_devanga_app', 'namma_matrimony', 'CREATE'), false),
    ('Create temporary tables',
      has_database_privilege('namma_devanga_app', 'namma_matrimony', 'TEMP'), false),
    ('Use shared schema',
      has_schema_privilege('namma_devanga_app', 'shared', 'USAGE'), true),
    ('Create in shared schema',
      has_schema_privilege('namma_devanga_app', 'shared', 'CREATE'), false),
    ('Use Devanga schema',
      has_schema_privilege('namma_devanga_app', 'namma_devanga_matrimony', 'USAGE'), true),
    ('Create in Devanga schema',
      has_schema_privilege('namma_devanga_app', 'namma_devanga_matrimony', 'CREATE'), false),
    ('Use public schema',
      has_schema_privilege('namma_devanga_app', 'public', 'USAGE'), false),
    ('Member of shared owner role',
      pg_has_role('namma_devanga_app', 'namma_shared_owner', 'MEMBER'), false),
    ('Member of Devanga owner role',
      pg_has_role('namma_devanga_app', 'namma_devanga_owner', 'MEMBER'), false)
)
SELECT
  check_name,
  actual,
  expected,
  CASE WHEN actual IS NOT DISTINCT FROM expected THEN 'PASS' ELSE 'FAIL' END AS result
FROM checks;
