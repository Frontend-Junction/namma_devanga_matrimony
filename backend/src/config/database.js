import pg from "pg";
import { env } from "./environment.js";

const { Pool } = pg;

const pool = new Pool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  ssl: env.DB_SSL ? { rejectUnauthorized: true } : false,

  max: env.DB_POOL_MAX,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  application_name: "namma_devanga_matrimony",
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error.code ?? "UNKNOWN");
});

// Application repositories will use explicit schema-qualified table names.
export async function checkDatabaseConnection() {
  const { rows } = await pool.query(
    `SELECT
       current_database() AS database_name,
       current_user AS database_user,
       COALESCE(
         has_schema_privilege(to_regnamespace($1), 'USAGE'),
         false
       ) AS schema_access`,
    [env.DB_SCHEMA],
  );

  const info = rows[0];

  if (!info.schema_access) {
    throw new Error("Community schema is missing or access is not granted.");
  }

  return {
    database: info.database_name,
    schema: env.DB_SCHEMA,
    user: info.database_user,
  };
}

export async function closeDatabase() {
  await pool.end();
}

export default pool;
