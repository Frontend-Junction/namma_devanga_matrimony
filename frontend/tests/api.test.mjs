import test from "node:test";
import assert from "node:assert/strict";
import {
  api,
  query,
  signIn,
  signOut,
  clearSession,
  onSessionChange,
  restoreSession,
} from "../src/services/api.js";
const user = { userId: "1", role: "MEMBER", email: "fictional@example.test" };
const response = (data, status = 200) =>
  new Response(
    JSON.stringify(
      status >= 400
        ? { success: false, message: "Denied", code: "DENIED" }
        : { success: true, data },
    ),
    { status, headers: { "Content-Type": "application/json" } },
  );
let requests = [];
function stub(handler) {
  requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return handler(url, options);
  };
}
test("public request includes trusted header but no bearer", async () => {
  clearSession();
  stub(() => response({ castes: [] }));
  assert.deepEqual(await api("/masters", { public: true }), { castes: [] });
  assert.equal(requests[0].options.headers["X-NDM-Client"], "web");
  assert.equal(requests[0].options.headers.Authorization, undefined);
});
test("login uses cookie credentials and memory token", async () => {
  stub(() => response({ user, accessToken: "access1" }));
  let notified;
  onSessionChange((v) => (notified = v));
  await signIn(user.email, "example-password");
  assert.deepEqual(notified, user);
  assert.equal(requests[0].options.credentials, "include");
  await api("/members/me/profile");
  assert.equal(requests[1].options.headers.Authorization, "Bearer access1");
});
test("registration OTP uses only its scoped token", async () => {
  stub(() => response({ verified: true }));
  await api("/otp/verify", {
    method: "POST",
    token: "reg-token",
    body: { channel: "email", otp: "123456" },
  });
  assert.equal(requests[0].options.headers.Authorization, "Bearer reg-token");
  assert.equal(JSON.parse(requests[0].options.body).otp, "123456");
});
test("multipart uses browser boundary, not JSON", async () => {
  stub(() => response({}));
  const f = new FormData();
  f.append("biodata", "{}");
  await api("/biodata/register", {
    method: "POST",
    token: "reg-token",
    body: f,
  });
  assert.equal(requests[0].options.headers["Content-Type"], undefined);
  assert.equal(requests[0].options.body, f);
});
test("single flight refresh", async () => {
  stub(() => response({ user, accessToken: "access2" }));
  await Promise.all([restoreSession(), restoreSession(), restoreSession()]);
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /\/auth\/refresh$/);
});
test("401 refresh and retry keeps same identity", async () => {
  stub((url, options) =>
    url.endsWith("/auth/refresh")
      ? response({ user, accessToken: "access3" })
      : options.headers.Authorization === "Bearer access3"
        ? response({ ok: true })
        : response(null, 401),
  );
  assert.deepEqual(await api("/members/me/profile"), { ok: true });
  assert.equal(requests.length, 3);
});
test("401 cannot replay a request under a different role", async () => {
  stub((url) =>
    url.endsWith("/auth/refresh")
      ? response({ user: { ...user, role: "ADMIN" }, accessToken: "other" })
      : response(null, 401),
  );
  await assert.rejects(api("/members/me/profile"), { status: 401 });
  assert.equal(requests.length, 2);
});
test("logout calls backend and clears actor", async () => {
  let notified;
  onSessionChange((v) => (notified = v));
  stub(() => response(null));
  await signOut();
  assert.equal(notified, null);
  assert.match(requests[0].url, /\/auth\/logout$/);
});
test("API errors expose safe server message", async () => {
  stub(() => response(null, 403));
  await assert.rejects(api("/admin/setup", { public: true }), {
    status: 403,
    message: "Denied",
  });
});
test("query and absolute URL boundary", async () => {
  assert.equal(query({ page: 1, status: "", id: null }), "?page=1");
  await assert.rejects(api("https://evil.example/"), /Invalid API path/);
});
