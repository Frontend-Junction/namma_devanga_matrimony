import test from "node:test";
import assert from "node:assert/strict";
import { errorHandler } from "../src/middleware/error.middleware.js";
import { AppError } from "../src/utils/apiResponse.js";

function run(error, originalUrl, env = "production") {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = env;
  let status, body;
  try {
    errorHandler(error, { originalUrl, method: "POST" }, {
      headersSent: false,
      status(n) { status = n; return this; },
      json(value) { body = value; return this; }
    }, () => { throw new Error("Unexpected next call"); });
    return { status, body };
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
}
test("production first-admin config errors are generic", () => {
  for (const code of ["SETUP_DISABLED", "SETUP_UNAVAILABLE", "LOCAL_SETUP_REQUIRED", "ADMIN_CREATION_DISABLED", "UNTRUSTED_ORIGIN"]) {
    const { status, body } = run(new AppError("ADMIN_BOOTSTRAP_CODE=secret", 403, code), "/api/v1/admin/setup");
    assert.equal(status, 403);
    assert.equal(body.code, "ADMIN_REQUEST_UNAVAILABLE");
    assert.doesNotMatch(JSON.stringify(body), /BOOTSTRAP|secret|SETUP_DISABLED/);
  }
});
test("production admin authentication uses a known message, not the exception message", () => {
  const { status, body } = run(new AppError("Internal account details", 401, "INVALID_CREDENTIALS"), "/api/v1/auth/admin/login");
  assert.equal(status, 401);
  assert.equal(body.message, "Invalid email, password or authentication code.");
});
test("production unexpected admin failure does not expose stack or secrets", () => {
  const { status, body } = run(new Error("postgres secret"), "/api/v1/admin/accounts");
  assert.equal(status, 500);
  assert.doesNotMatch(JSON.stringify(body), /postgres|secret/);
});
test("production service failure hides infrastructure details", () => {
  const { status, body } = run(new AppError("DB credentials incorrect", 503, "PAYMENT_ACCOUNT_UNAVAILABLE"), "/api/v1/payments/orders");
  assert.equal(status, 503);
  assert.equal(body.code, "SERVICE_UNAVAILABLE");
  assert.doesNotMatch(JSON.stringify(body), /credentials|PAYMENT_ACCOUNT_UNAVAILABLE/);
});
test("ordinary business validation and local diagnostics remain available", () => {
  const invalid = run(new AppError("Enter your name.", 400, "INVALID_INPUT"), "/api/v1/biodata/register");
  assert.equal(invalid.body.message, "Enter your name.");
  const local = run(new AppError("First-admin setup is disabled.", 403, "SETUP_DISABLED"), "/api/v1/admin/setup", "development");
  assert.equal(local.body.code, "SETUP_DISABLED");
});
