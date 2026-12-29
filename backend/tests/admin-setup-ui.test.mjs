import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { validateInput, provisionAdmin, SetupError, checkDatabase } from "../scripts/admin-setup/provisioning.mjs";
import { startLocalServer } from "../scripts/admin-setup/local-server.mjs";
import { verifyPassword } from "../src/utils/password.js";

const body = { action: "create", email: " Admin@example.test ", password: "Test-only-secret-45", confirmPassword: "Test-only-secret-45", confirmReset: false };
const record = { user_id: "42", email: "admin@example.test", role: "ADMIN", account_status: "ACTIVE" };
function mockDb(responder = () => ({ rows: [], rowCount: 0 })) {
  const calls = [];
  return { calls, async query(sql, values) { calls.push([sql, values]); return responder(sql, values); } };
}
test("validates email, ten character minimum and password confirmation", () => {
  assert.equal(validateInput(body).email, "admin@example.test");
  for (const patch of [
    { email: "not-an-email" }, { password: "123456789", confirmPassword: "123456789" },
    { password: "x".repeat(129), confirmPassword: "x".repeat(129) }, { confirmPassword: "different" },
    { action: "reset" }, { role: "MEMBER" }, { action: "promote" },
  ]) assert.throws(() => validateInput({ ...body, ...patch }), SetupError);
});
test("creation uses salted scrypt and returns no password or hash", async () => {
  const db = mockDb(sql => sql.includes("INSERT INTO") ? { rows: [record], rowCount: 1 } : {});
  const result = await provisionAdmin(db, body);
  const insert = db.calls.find(([sql]) => sql.includes("INSERT INTO"));
  assert.match(insert[0], /'ADMIN','ACTIVE'/);
  assert.equal(insert[1][0], "admin@example.test");
  assert.equal(await verifyPassword(body.password, insert[1][1]), true);
  assert.equal(db.calls.at(-1)[0], "COMMIT");
  assert.deepEqual(result, { action: "create", userId: "42", email: record.email, role: "ADMIN", accountStatus: "ACTIVE" });
  assert.ok(!JSON.stringify(db.calls).includes(body.password));
});
test("duplicate email rolls back; never promotes or resets", async () => {
  const db = mockDb(sql => {
    if (sql.includes("INSERT INTO")) throw Object.assign(new Error("private details"), { code: "23505" });
    return {};
  });
  await assert.rejects(provisionAdmin(db, body, async () => "hash"), error => error.status === 409);
  assert.equal(db.calls.at(-1)[0], "ROLLBACK");
  assert.ok(!db.calls.some(([sql]) => sql.includes("UPDATE")));
});
test("reset locks admin only and revokes sessions atomically without changing account status", async () => {
  const db = mockDb(sql => {
    if (sql.includes("FOR UPDATE")) return { rows: [{user_id: "42"}], rowCount: 1 };
    if (sql.includes("UPDATE namma_devanga_matrimony.users")) return { rows: [{...record, account_status: "SUSPENDED"}], rowCount: 1 };
    return {};
  });
  const result = await provisionAdmin(db, {...body, action: "reset", confirmReset: true}, async () => "hash");
  const lock = db.calls.find(([sql]) => sql.includes("FOR UPDATE"));
  assert.match(lock[0], /role='ADMIN'/);
  assert.equal(result.accountStatus, "SUSPENDED");
  assert.ok(db.calls.some(([sql, values]) => sql.includes("auth_sessions SET revoked_at") && values[0] === "42"));
  assert.equal(db.calls.at(-1)[0], "COMMIT");
});
test("reset refuses member or missing account", async () => {
  const db = mockDb();
  await assert.rejects(provisionAdmin(db, {...body, action: "reset", confirmReset: true}, async () => "hash"), e => e.status === 404);
  assert.equal(db.calls.at(-1)[0], "ROLLBACK");
  assert.ok(!db.calls.some(([sql]) => sql.includes("UPDATE namma")));
});
test("preflight rejects missing password-only DB migration", async () => {
  const db = mockDb(sql => sql.startsWith("SELECT") ? { rows: [{database: "namma_matrimony", ready: true, mode_ready:false, permitted:true}] } : {});
  await assert.rejects(checkDatabase(db), SetupError);
  assert.equal(db.calls.at(-1)[0], "ROLLBACK");
});
test("loopback HTTP rejects invalid origin, host, token and body; stops after successful action", async t => {
  let writes = 0;
  const server = await startLocalServer({ provision: async input => {
    validateInput(input); writes++; return { action: "create", email: record.email, role: "ADMIN", accountStatus: "ACTIVE" };
  } });
  t.after(() => server.close());
  const url = new URL(server.url), token = url.hash.slice(1);
  const target = url.origin + "/api/setup";
  const post = (override = {}, data = body) => fetch(target, {method: "POST", headers: {
    "Content-Type": "application/json", Origin: url.origin, "X-Admin-Setup-Key": token, ...override,
  }, body: JSON.stringify(data)});
  const page = await fetch(url.origin);
  assert.match(await page.text(), /Create administrator/);
  assert.match(page.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal(page.headers.get("cache-control"), "no-store");
  assert.equal((await post({Origin: "https://other.example"})).status, 403);
  assert.equal((await post({"X-Admin-Setup-Key":"invalid"})).status, 403);
  const status = await new Promise((resolve, reject) => {
    const req = http.get(url.origin, {headers: {Host: "other.example"}}, res => {res.resume();resolve(res.statusCode);});
    req.on("error", reject);
  });
  assert.equal(status, 403);
  assert.equal((await post({"Content-Type":"text/plain"})).status, 415);
  assert.equal((await post({}, {...body, password: "x".repeat(5000)})).status, 413);
  assert.equal((await post({}, {...body, confirmPassword:"wrong"})).status, 400);
  assert.equal(writes, 0);
  const response = await post();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).role, "ADMIN");
  await server.closed;
  assert.equal(writes, 1);
  await assert.rejects(fetch(url.origin));
});
test("setup expires without creating any account", async () => {
  const server = await startLocalServer({ provision: async () => assert.fail("unexpected write"), lifetimeMs: 30 });
  await server.closed;
  await assert.rejects(fetch(new URL(server.url).origin));
});
