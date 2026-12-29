// Operator-only tool. Never mount on the public Express application.
import pg from "pg";
import { env } from "../src/config/environment.js";
import { authConfig } from "../src/config/auth.config.js";
import { prompts } from "./terminal-prompts.mjs";
import { checkDatabase, provisionAdmin, SetupError } from "./admin-setup/provisioning.mjs";
import { startLocalServer } from "./admin-setup/local-server.mjs";

let p, db, setup;
const stop = () => { if (setup) void setup.close(); else process.exit(130); };
try {
  if (authConfig.adminMfaMode !== "password_only") {
    throw new SetupError("This tool requires ADMIN_MFA_MODE=password_only in your existing .env and the Batch 7 update. Use authenticator provisioning for TOTP mode.");
  }
  console.log("Administrator setup | " + env.NODE_ENV + " | " + env.DB_HOST + "/" + env.DB_NAME);
  if (!["localhost", "127.0.0.1", "::1"].includes(env.DB_HOST) && !env.DB_SSL) {
    throw new SetupError("A remote DB requires DB_SSL=true and a trusted server certificate.");
  }
  p = prompts();
  if (env.NODE_ENV === "production" && (await p.ask("Password-only production admin setup. Type PROVISION to continue: ")).trim() !== "PROVISION") {
    throw new SetupError("Cancelled.");
  }
  const user = (await p.ask("PostgreSQL administrator username [postgres]: ")).trim() || "postgres";
  if (user === env.DB_USER) throw new SetupError("Use a database owner account, not the restricted application account.");
  const password = await p.secret("PostgreSQL administrator password (hidden): ");
  p.close(); p = null;
  db = new pg.Client({
    host: env.DB_HOST, port: env.DB_PORT, database: env.DB_NAME, user, password,
    ssl: env.DB_SSL ? { rejectUnauthorized: true } : false,
    connectionTimeoutMillis: 5000,
    statement_timeout: 15000,
    application_name: "ndm-local-admin-setup",
  });
  let lostConnection = false;
  db.on("error", () => {
    lostConnection = true;
    console.error("Database connection lost. Restart setup and verify the account before retrying.");
    if (setup) void setup.close();
  });
  await db.connect();
  await checkDatabase(db);
  setup = await startLocalServer({
    provision: body => provisionAdmin(db, body),
    onSuccess: result => console.log(result.action === "create" ? "Administrator created successfully." : "Administrator password updated successfully."),
  });
  if (lostConnection) void setup.close();
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  console.log("\nOpen this PRIVATE, short-lived URL in the browser on this computer:\n" + setup.url);
  console.log("\nExpires in 10 minutes or after one successful action. Ctrl+C cancels.");
  await setup.closed;
  console.log("Admin setup closed.");
} catch (error) {
  if (error.code === "28P01") console.error("Setup failed: Incorrect PostgreSQL administrator username or password.");
  else if (error instanceof SetupError) console.error("Setup failed:", error.message);
  else console.error("Setup failed. Check database connectivity, Batch 7 migrations and configuration." + (error.code ? " (" + error.code + ")" : ""));
  process.exitCode = 1;
} finally {
  if (setup) await setup.close();
  if (db) await db.end().catch(() => {});
  if (p) p.close();
  process.removeListener("SIGINT", stop);
  process.removeListener("SIGTERM", stop);
}
