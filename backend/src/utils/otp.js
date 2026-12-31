import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export const OTP_POLICY = Object.freeze({
  digits: 6,
  ttlSeconds: 300,
  resendSeconds: 60,
  maxAttempts: 3,
  sessionHours: 2,
});

export const createSessionToken = () => randomBytes(32).toString("base64url");
export const hashSessionToken = (token) => createHash("sha256").update(token).digest("hex");
export const createOtp = () => String(randomInt(0, 10 ** OTP_POLICY.digits)).padStart(OTP_POLICY.digits, "0");

const mac = (secret, parts) =>
  createHmac("sha256", Buffer.from(secret, "hex"))
    .update(JSON.stringify(parts)).digest("hex");

export function digestOtp(secret, { sessionId, challengeId, channel, destination, otp }) {
  return mac(secret, ["otp-v1", sessionId, challengeId, channel, destination, otp]);
}

export const hashRateLimitKey = (secret, scope, subject) => mac(secret, ["rate-v1", scope, subject]);

export function equalDigest(a, b) {
  if (typeof a !== "string" || typeof b !== "string" ||
      !/^[a-f0-9]{64}$/.test(a) || !/^[a-f0-9]{64}$/.test(b)) return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
