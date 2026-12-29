import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
// OWASP scrypt profile; stable Node built-in, no native npm addon.
const params = Object.freeze({ N: 65536, r: 8, p: 2, maxmem: 96 * 1024 * 1024 });
const prefix = "scrypt-v1";

function validInput(password) {
  return typeof password === "string" && password.length > 0 && Buffer.byteLength(password, "utf8") <= 1024;
}

// Registration password-length policy is enforced at the upcoming Biodata API.
export async function hashPassword(password) {
  if (!validInput(password)) throw new TypeError("Invalid password input.");
  const salt = randomBytes(16);
  const key = await derive(password, salt, 64, params);
  return [prefix, salt.toString("hex"), key.toString("hex")].join("$");
}

export async function verifyPassword(password, stored) {
  if (!validInput(password) || typeof stored !== "string") return false;
  const [format, salt, hash, extra] = stored.split("$");
  if (format !== prefix || extra !== undefined || !/^[a-f0-9]{32}$/.test(salt ?? "") ||
      !/^[a-f0-9]{128}$/.test(hash ?? "")) return false;
  const key = await derive(password, Buffer.from(salt, "hex"), 64, params);
  return timingSafeEqual(key, Buffer.from(hash, "hex"));
}
