import test from "node:test";
import assert from "node:assert/strict";
import { adminAuthError } from "../src/services/adminErrors.js";
import { api } from "../src/services/api.js";

test("disabled setup does not reveal backend configuration", () => {
  const result = adminAuthError({ code: "SETUP_DISABLED", message: "Set ADMIN_BOOTSTRAP_CODE=secret in backend/.env" }, true);
  assert.equal(result, "Unable to create administrator. Please contact your system administrator for assistance.");
});

test("unknown administrator failures never echo the raw error", () => {
  for (const code of ["SETUP_UNAVAILABLE", "UNTRUSTED_ORIGIN", "LOCAL_SETUP_REQUIRED", "ADMIN_CREATION_DISABLED", "XX000", "__proto__"]) {
    assert.doesNotMatch(adminAuthError({ code, message: "SQL error: confidential" }, true), /SQL|confidential|__proto__/);
  }
});

test("known login failures remain helpful", () => {
  assert.equal(adminAuthError({ code: "INVALID_CREDENTIALS", message: "database path" }), "Invalid email, password or authentication code.");
  assert.match(adminAuthError({ status: 429 }), /Too many requests/);
  assert.match(adminAuthError({ code: "PASSWORD_MISMATCH" }, true), /Passwords must match/);
});

test("API suppresses raw upstream service errors while retaining status and code", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ success: false, message: "DB_PASSWORD=secret", code: "INTERNAL_ERROR" }), { status: 503 });
  await assert.rejects(api("/members/me/profile", { public: true }), { status: 503, code: "INTERNAL_ERROR", message: "Service temporarily unavailable. Please try again later." });
});
