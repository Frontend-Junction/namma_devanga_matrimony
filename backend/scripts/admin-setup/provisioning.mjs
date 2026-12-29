import { validEmail } from "../../src/modules/auth/auth.validation.js";
import { hashPassword } from "../../src/utils/password.js";

const schema = "namma_devanga_matrimony";
export class SetupError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function validateInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(k => !["action", "email", "password", "confirmPassword", "confirmReset"].includes(k)) ||
      !["create", "reset"].includes(body.action)) {
    throw new SetupError("Invalid setup request.");
  }
  const email = validEmail(body.email);
  if (!email) throw new SetupError("Enter a valid email address.");
  const password = body.password;
  if (typeof password !== "string" || [...password].length < 10 ||
      Buffer.byteLength(password, "utf8") > 128 || !password.trim() || password.includes("\0")) {
    throw new SetupError("Password must contain at least 10 characters and at most 128 UTF-8 bytes.");
  }
  if (password !== body.confirmPassword) throw new SetupError("Passwords do not match.");
  if (body.action === "reset" && body.confirmReset !== true) {
    throw new SetupError("Confirm that existing admin sessions will be signed out.");
  }
  return { action: body.action, email, password };
}

export async function checkDatabase(db) {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL ROLE namma_devanga_owner");
    const { rows } = await db.query(`SELECT current_database() AS database,
      to_regprocedure('namma_devanga_matrimony.review_pending_profile(bigint,uuid,text,text,text,text,boolean)') IS NOT NULL AS ready,
      EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'namma_devanga_matrimony.auth_sessions'::regclass
          AND conname = 'auth_sessions_mfa_admin_only' AND convalidated
      ) AS mode_ready,
      has_table_privilege(current_user, 'namma_devanga_matrimony.users', 'INSERT') AND
      has_table_privilege(current_user, 'namma_devanga_matrimony.users', 'UPDATE') AND
      has_table_privilege(current_user, 'namma_devanga_matrimony.auth_sessions', 'UPDATE') AS permitted`);
    if (rows[0]?.database !== "namma_matrimony" || !rows[0]?.ready || !rows[0]?.mode_ready || !rows[0]?.permitted) {
      throw new SetupError("Apply the Batch 7 admin login update and migration 006 first, using the correct database owner.");
    }
  } finally {
    await db.query("ROLLBACK");
  }
}

// Only this local operator utility calls these owner-level queries.
export async function provisionAdmin(db, body, hasher = hashPassword) {
  const { action, email, password } = validateInput(body);
  const hash = await hasher(password);
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL ROLE namma_devanga_owner");
    await db.query("SET LOCAL lock_timeout = '5s'");
    await db.query("SET LOCAL statement_timeout = '15s'");
    let row;
    if (action === "create") {
      const result = await db.query(`INSERT INTO ${schema}.users
        (email,password_hash,role,account_status)
        VALUES ($1,$2,'ADMIN','ACTIVE')
        RETURNING user_id::text,email,role,account_status`, [email, hash]);
      row = result.rows[0];
    } else {
      // Lock the user to serialize with login; never modify a member account.
      const existing = await db.query(`SELECT user_id FROM ${schema}.users
        WHERE email=$1 AND role='ADMIN' FOR UPDATE`, [email]);
      if (!existing.rowCount) throw new SetupError("No administrator exists with that email address.", 404);
      const id = existing.rows[0].user_id;
      const result = await db.query(`UPDATE ${schema}.users
        SET password_hash=$2,updated_at=clock_timestamp()
        WHERE user_id=$1 AND role='ADMIN'
        RETURNING user_id::text,email,role,account_status`, [id, hash]);
      row = result.rows[0];
      await db.query(`UPDATE ${schema}.auth_sessions SET revoked_at=clock_timestamp()
        WHERE user_id=$1 AND revoked_at IS NULL`, [id]);
    }
    await db.query("COMMIT");
    return { action, userId: row.user_id, email: row.email, role: row.role, accountStatus: row.account_status };
  } catch (error) {
    await db.query("ROLLBACK").catch(() => {});
    if (error instanceof SetupError) throw error;
    if (error.code === "23505") {
      throw new SetupError("That email is already registered. Use another email or reset the existing administrator password.", 409);
    }
    if (["40P01", "55P03", "57014", "40001"].includes(error.code)) {
      throw new SetupError("Database is busy. Please retry.", 503);
    }
    throw new SetupError("Database operation failed. Check the migration and database permissions.", 500);
  }
}
