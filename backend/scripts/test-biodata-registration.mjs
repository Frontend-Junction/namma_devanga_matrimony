// Local-only, uses real Batch 5 console OTP flow. No production delivery.
import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { env } from "../src/config/environment.js";

if (env.NODE_ENV !== "development" || env.EMAIL_MODE !== "console" || env.SMS_MODE !== "console") {
  throw new Error("Run only with NODE_ENV=development and EMAIL_MODE=SMS_MODE=console; restart the server using the same .env.");
}

const paths = process.argv.slice(2);
if (paths.length < 1 || paths.length > 3) {
  console.error('Usage: node scripts/test-biodata-registration.mjs "D:\\path\\test.jpg" [photo2.png] [photo3.jpeg]');
  process.exit(1);
}
const photos = [];
for (const path of paths) {
  const ext = extname(path).toLowerCase();
  if (![".jpg", ".jpeg", ".png"].includes(ext)) throw new Error("Use JPG, JPEG or PNG photos.");
  const b = await readFile(path);
  if (!b.length || b.length > 5 * 1024 * 1024) throw new Error("Each image must be 1 byte to 5 MB.");
  photos.push({ name: basename(path), blob: new Blob([b], { type: ext === ".png" ? "image/png" : "image/jpeg" }) });
}
const base = "http://127.0.0.1:" + env.PORT + "/api/v1";
let token;
async function call(path, { json, form, method = "POST" } = {}) {
  const headers = token ? { Authorization: "Bearer " + token } : {};
  if (json) headers["Content-Type"] = "application/json";
  const res = await fetch(base + path, {
    method, headers, body: form ?? (json ? JSON.stringify(json) : undefined),
    signal: AbortSignal.timeout(120_000),
  });
  const out = await res.json();
  if (!res.ok || !out.success) throw new Error(`HTTP ${res.status} ${out.code ?? ""}: ${out.message ?? "Request failed"}`);
  return out.data;
}
const rl = createInterface({ input: stdin, output: stdout });
try {
  const payload = JSON.parse(await readFile(new URL("../examples/biodata-registration.json", import.meta.url), "utf8"));
  console.log("Ensure the running server was restarted with BOTH delivery modes set to console.");
  const confirmed = await rl.question("Is this your isolated local development server? Type YES: ");
  if (confirmed !== "YES") throw new Error("Cancelled.");
  payload.email = (await rl.question("Test email (unique, example.test domain): ")).trim();
  payload.mobile = (await rl.question("Unused 10-digit TEST mobile [console only]: ")).trim();
  if (!/^[^\s@]+@example\.test$/i.test(payload.email) || !/^[6-9]\d{9}$/.test(payload.mobile)) {
    throw new Error("Use a fabricated @example.test email and valid-format test mobile.");
  }
  const primary = (await rl.question(`Primary photo number (1-${photos.length}, default 1): `)).trim() || "1";
  payload.primaryPhotoIndex = Number(primary) - 1;
  if (!Number.isInteger(payload.primaryPhotoIndex) || payload.primaryPhotoIndex < 0 ||
      payload.primaryPhotoIndex >= photos.length) throw new Error("Invalid primary photo number.");
  ({ registrationToken: token } = await call("/otp/session"));
  for (const channel of ["email", "mobile"]) {
    const sent = await call("/otp/send", { json: { channel, destination: payload[channel] } });
    if (sent.simulated !== true) throw new Error("Unexpected real delivery mode; stop and check the server configuration.");
    const otp = (await rl.question(`Enter ${channel} OTP shown in the server terminal: `)).trim();
    await call("/otp/verify", { json: { channel, otp } });
    console.log(channel + " verified in development.");
  }
  const form = new FormData();
  form.append("biodata", JSON.stringify(payload));
  for (const p of photos) form.append("photos", p.blob, p.name);
  const result = await call("/biodata/register", { form });
  console.log("Registration completed:", result);
  // The same session must not authorize another registration.
  const replay = await fetch(base + "/biodata/register", {
    method: "POST", headers: { Authorization: "Bearer " + token }, body: new FormData(),
    signal: AbortSignal.timeout(30_000),
  });
  if (replay.status !== 401) throw new Error("Replay check: expected HTTP 401, received " + replay.status);
  console.log("Replay check passed. The registration session cannot be reused.");
} catch (error) {
  console.error("Test failed:", error.message);
  process.exitCode = 1;
} finally {
  rl.close();
}
