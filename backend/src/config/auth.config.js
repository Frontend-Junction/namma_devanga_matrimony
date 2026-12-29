// environment.js loads the existing backend/.env. New keys are checked independently
// so no previous environment file or schema needs replacing.
import { env } from "./environment.js";

function key(name) {
  const value = process.env[name];
  if (!/^[a-fA-F0-9]{64}$/.test(value ?? "") || /^([a-f0-9])\1{63}$/i.test(value)) {
    throw new Error("Missing or invalid " + name + " (generate a fresh 32-byte hex secret).");
  }
  return value.toLowerCase();
}
function integer(name, fallback, min, max) {
  const text = process.env[name] ?? String(fallback);
  const n = Number(text);
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(n) || n < min || n > max) {
    throw new Error("Invalid " + name);
  }
  return n;
}

const jwtSecret = key("JWT_ACCESS_SECRET");
// Switching modes is an operator-only setting, never a login request option.
const adminMfaMode = process.env.ADMIN_MFA_MODE ?? "totp";
if (!["totp", "password_only"].includes(adminMfaMode)) {
  throw new Error("ADMIN_MFA_MODE must be totp or password_only.");
}
const mfaKey = adminMfaMode === "totp" || process.env.ADMIN_TOTP_ENCRYPTION_KEY
  ? key("ADMIN_TOTP_ENCRYPTION_KEY") : null;
const keys = [jwtSecret, env.OTP_HMAC_SECRET.toLowerCase(), ...(mfaKey ? [mfaKey] : [])];
if (new Set(keys).size !== keys.length) {
  throw new Error("JWT, TOTP encryption and OTP HMAC keys must be distinct.");
}

export const authConfig = Object.freeze({
  environment: env.NODE_ENV,
  frontendUrl: env.FRONTEND_URL,
  jwtSecret,
  mfaKey,
  adminMfaMode,
  rateSecret: env.OTP_HMAC_SECRET,
  accessSeconds: integer("JWT_ACCESS_TTL_MINUTES", 15, 5, 30) * 60,
  memberSessionSeconds: integer("MEMBER_SESSION_TTL_DAYS", 7, 1, 14) * 86400,
  adminSessionSeconds: integer("ADMIN_SESSION_TTL_MINUTES", 120, 15, 240) * 60,
  refreshCookieName: env.NODE_ENV === "production" ? "__Secure-ndm_refresh" : "ndm_refresh",
});
