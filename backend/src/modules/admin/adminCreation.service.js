import { createHash } from "node:crypto";
import { AppError } from "../../utils/apiResponse.js";
import { validEmail } from "../auth/auth.validation.js";
import { hashPassword } from "../../utils/password.js";
import { hashRateLimitKey } from "../../utils/otp.js";
import { incrementLimit } from "../otp/otp.repository.js";

export function parseAdminCreation(body) {
  const fields = ["email", "password", "confirmPassword"];
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(key => !fields.includes(key))) {
    throw new AppError("Invalid administrator creation request.", 400, "INVALID_ADMIN_INPUT");
  }
  const email = validEmail(body.email);
  if (!email) throw new AppError("Enter a valid email address.", 400, "INVALID_EMAIL");
  const password = body.password;
  if (typeof password !== "string" || [...password].length < 10 ||
      Buffer.byteLength(password,"utf8") > 128 || !password.trim() || password.includes("\0")) {
    throw new AppError("Use a password of at least 10 characters and at most 128 UTF-8 bytes.",400,"INVALID_PASSWORD");
  }
  if (body.confirmPassword !== password) throw new AppError("Passwords do not match.",400,"PASSWORD_MISMATCH");
  return {email,password};
}

export function createAdminCreationService({pool, config, bootstrapEnabled, bootstrapCode="", hasher=hashPassword, limitCounter=incrementLimit}) {
  let active = 0;
  async function limit(scope, subject, max) {
    const allowed=await limitCounter(pool,scope,hashRateLimitKey(config.rateSecret,scope,subject),900,max);
    if (!allowed) throw new AppError("Too many requests. Try again later.",429,"ADMIN_CREATION_LIMITED");
  }
  return async function create({body,bootstrap,auth,ip}) {
    if (config.adminMfaMode !== "password_only") {
      throw new AppError("Web administrator creation is available only in password-only mode.",403,"ADMIN_CREATION_DISABLED");
    }
    let setupDigest = null;
    if (bootstrap) {
      if (!bootstrapEnabled || config.environment !== "development") throw new AppError("First-admin setup is disabled. Sign in as an existing administrator.",403,"SETUP_DISABLED");
      const code = typeof bootstrapCode === "string" ? bootstrapCode.trim().toLowerCase() : "";
      if (!/^[0-9a-f]{64}$/.test(code)) throw new AppError("First-admin setup is not configured on the server.",403,"SETUP_DISABLED");
      setupDigest = createHash("sha256").update(code,"utf8").digest();
      await limit("admin-bootstrap-ip",ip,8);
      await limit("admin-bootstrap-global","all",16);
    } else {
      if (auth?.role !== "ADMIN" || !auth.userId || !auth.sessionId) {
        throw new AppError("Sign in as an administrator.",403,"FORBIDDEN");
      }
      await limit("admin-create-actor",String(auth.userId),10);
    }
    const {email,password} = parseAdminCreation(body);
    if (active>=2) throw new AppError("Administrator creation is busy. Try again.",503,"ADMIN_CREATION_BUSY");
    active++;
    try {
      const hash = await hasher(password);
      const {rows} = await pool.query(
        "SELECT * FROM namma_devanga_matrimony.create_web_admin($1,$2,$3,$4,$5,$6)",
        [email,hash,setupDigest,bootstrap?null:auth.userId,bootstrap?null:auth.sessionId,config.environment],
      );
      const row=rows[0];
      if (!row || row.role !== "ADMIN") throw new Error("Creation result unavailable.");
      return {userId:String(row.user_id),email:row.email,role:row.role,accountStatus:row.account_status};
    } catch(error) {
      if (error.code==="NC001") throw new AppError("First-admin setup is unavailable. If an administrator exists, sign in; otherwise check the server configuration.",403,"SETUP_UNAVAILABLE");
      if (error.code==="NC002") throw new AppError("Invalid administrator details.",400,"INVALID_ADMIN_INPUT");
      if (error.code==="NC003") throw new AppError("A current administrator session is required.",403,"FORBIDDEN");
      if (error.code==="23505") {
        // For unauthenticated setup, avoid revealing which email belongs to a member.
        throw new AppError(bootstrap?"Unable to create this account. Check the details and try another email.":"That email is already registered.",409,"ACCOUNT_EXISTS");
      }
      throw error;
    } finally { active--; }
  };
}
