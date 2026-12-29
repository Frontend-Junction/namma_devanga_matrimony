// One-time DBA provisioning. No default credentials, no public registration,
// no application-role elevation, no password/TOTP seed in the .env.
import pg from "pg";
import { env } from "../src/config/environment.js";
import { authConfig } from "../src/config/auth.config.js";
import { validEmail } from "../src/modules/auth/auth.validation.js";
import { hashPassword } from "../src/utils/password.js";
import { createTotpSecret,base32Encode,encryptTotp,matchTotp } from "../src/utils/adminTotp.js";
import { prompts } from "./terminal-prompts.mjs";

if(authConfig.adminMfaMode!=="totp") throw new Error("This optional DBA helper is for TOTP enrollment only. Use the administrator creation UI in password_only mode.");
const p=prompts();
let db;
try{
  console.log("Create an administrator for "+env.DB_NAME+" / "+env.DB_SCHEMA+" ("+env.NODE_ENV+").");
  const username=(await p.ask("PostgreSQL administrator/owner-capable username [postgres]: ")).trim()||"postgres";
  if(username===env.DB_USER)throw new Error("Do not use the restricted application DB role.");
  const dbaPassword=await p.secret("PostgreSQL administrator password (hidden): ");
  const email=validEmail(await p.ask("New ADMIN email address: "));
  if(!email)throw new Error("Invalid email.");
  const pw=await p.secret("New administrator password (10+ characters, hidden): ");
  const confirm=await p.secret("Confirm administrator password (hidden): ");
  if(pw!==confirm||[...pw].length<10||Buffer.byteLength(pw,"utf8")>128||!pw.trim()||pw.includes("\0"))throw new Error("Passwords must match and be 10+ characters, at most 128 UTF-8 bytes.");
  db=new pg.Client({host:env.DB_HOST,port:env.DB_PORT,database:env.DB_NAME,user:username,password:dbaPassword,
    ssl:env.DB_SSL?{rejectUnauthorized:true}:false,connectionTimeoutMillis:5000});
  await db.connect();
  const exists=await db.query("SELECT 1 FROM namma_devanga_matrimony.users WHERE email=$1",[email]);
  if(exists.rowCount)throw new Error("That email already belongs to a user. Provision a different admin email; do not promote members.");
  const seed=createTotpSecret();
  console.log("\nIn your authenticator app, choose manual setup / enter setup key.");
  console.log("Account: Namma Devanga Matrimony ("+email+")");
  console.log("Type: time-based | 6 digits | SHA-1 | 30 seconds");
  console.log("PRIVATE SETUP KEY (shown once; do not share or screenshot): "+base32Encode(seed));
  const code=(await p.secret("Enter current 6-digit code from authenticator (hidden): ")).trim();
  const counter=matchTotp(seed,code,-1);
  if(counter===null)throw new Error("Authenticator code was invalid. No admin was created; rerun setup.");
  const hash=await hashPassword(pw);
  if((await p.ask("Type CREATE to provision this ADMIN: ")).trim()!=="CREATE")throw new Error("Cancelled.");
  await db.query("BEGIN");
  try{
    await db.query("SET LOCAL ROLE namma_devanga_owner");
    const {rows}=await db.query(`INSERT INTO namma_devanga_matrimony.users (email,password_hash,role)
      VALUES ($1,$2,'ADMIN') RETURNING user_id`,[email,hash]);
    const id=rows[0].user_id;
    await db.query(`INSERT INTO namma_devanga_matrimony.admin_mfa_credentials(user_id,encrypted_secret,last_counter)
      VALUES ($1,$2,$3)`,[id,encryptTotp(seed,authConfig.mfaKey,id),counter]);
    await db.query("COMMIT");
    console.log("Administrator created. Wait for the next fresh authenticator code before signing in.");
    console.log("Keep your authenticator and encryption key backed up securely; no public recovery endpoint is included.");
  }catch(e){
    await db.query("ROLLBACK").catch(()=>{});
    // Avoid printing raw query errors, parameters or secrets.
    throw new Error("Database provisioning failed ("+(e.code??"UNKNOWN")+"). Check DBA role, migration and email uniqueness.");
  }
}catch(error){
  // Known local validation or safe database error code; no stack or raw parameters.
  if(error?.code)console.error("Setup failed:",error.code);
  else console.error("Setup failed:",error.message);
  process.exitCode=1;
}finally{
  if(db)await db.end().catch(()=>{});
  p.close();
}
