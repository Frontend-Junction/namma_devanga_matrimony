// Regression tests with mocked API responses, never a real administrator account.
// Run against Vite dev and production preview.
import { chromium } from "playwright";
import assert from "node:assert/strict";

const ROOT = "/nammaDevanaga-adminDashboard";
const CREATE = "/create-nammaDevanga-admin";
const MEMBER = { userId: "3", role: "MEMBER", email: "member@example.test", matrimonyId: "NDM00000003" };
const ADMIN = { userId: "1", role: "ADMIN", email: "admin@example.test" };

const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ["--no-sandbox"],
});

try {
  for (const base of [
    process.env.DEV_UI_URL || "http://localhost:5173",
    process.env.PROD_UI_URL || "http://localhost:4173",
  ]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    let user = MEMBER, rejectLogout = false, calls = [];
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/api/v1/**", async route => {
      const req = route.request(), path = new URL(req.url()).pathname.slice(7), method = req.method();
      const headers = {
        "Access-Control-Allow-Origin": new URL(base).origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Headers": "X-NDM-Client, Content-Type, Authorization",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      };
      const reply = (data, status = 200) => route.fulfill({
        status, headers,
        json: status >= 400 ? { success: false, code: "REQUEST_FAILED" } : { success: true, data },
      });
      if (method === "OPTIONS") return route.fulfill({ status: 204, headers });
      calls.push({ path, method, user: user?.role });
      if (path === "/auth/refresh") return user ? reply({ user, accessToken: "fixture-" + user.role }) : reply(null, 401);
      if (path === "/auth/logout") {
        if (rejectLogout) return reply(null, 503);
        user = null;
        return reply({});
      }
      if (path === "/auth/admin/login-policy") return reply({ requiresTotp: false });
      if (path === "/auth/admin/login") {
        assert.equal(user, null, "Login must follow explicit logout");
        user = ADMIN;
        return reply({ user, accessToken: "fixture-ADMIN" });
      }
      if (path.startsWith("/admin/")) {
        assert.equal(user?.role, "ADMIN", "No privileged request as a member");
        assert.equal(req.headers().authorization, "Bearer fixture-ADMIN");
        if (path === "/admin/accounts" && method === "POST") return reply({ role: "ADMIN" }, 201);
        if (path === "/admin/profiles") return reply({ profiles: [], page: 1, pageSize: 20, total: 0 });
        if (path === "/admin/operations/dashboard") return reply({ metrics: {} });
      }
      return reply(null, 404);
    });
    const switchButton = page.getByRole("button", { name: "Sign out & continue to administrator login", exact: true });
    const heading = name => page.getByRole("heading", { name, exact: true });
    const assertPath = path => assert.equal(new URL(page.url()).pathname, path);
    const checkSwitch = async (path, name) => {
      calls = [];
      await page.goto(base + path);
      await heading(name).waitFor();
      await switchButton.waitFor();
      assertPath(path);
      assert.equal(await page.locator("input[type=password]").count(), 0);
      assert.equal(await page.getByRole("link", { name: "Back to my dashboard" }).getAttribute("href"), "/dashboard");
      assert.equal(calls.filter(c => c.path === "/auth/logout" || c.path.startsWith("/admin/")).length, 0);
      assert.equal(user, MEMBER);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    };
    await checkSwitch(ROOT, "Administrator login");
    await checkSwitch(CREATE, "Create administrator");
    await checkSwitch(ROOT + "/reviews", "Administrator login");
    await page.reload();
    await switchButton.waitFor();
    assertPath(ROOT + "/reviews");
    console.log(base + ": member deep links and refresh stay on administrator route; no automatic logout or admin requests");

    rejectLogout = true;
    await switchButton.click();
    await page.getByText("Unable to sign out. Please try again.", { exact: true }).waitFor();
    await switchButton.waitFor();
    assertPath(ROOT + "/reviews");
    assert.equal(user, MEMBER);
    rejectLogout = false;
    await switchButton.click();
    await page.getByLabel("Email address").waitFor();
    assertPath(ROOT + "/reviews");
    assert.equal(user, null);
    await page.getByLabel("Email address").fill(ADMIN.email);
    await page.locator('input[autocomplete="current-password"]').fill("FictionalPassword123!");
    await page.getByRole("button", { name: "Secure login" }).click();
    await heading("Profile Reviews").waitFor();
    assertPath(ROOT + "/reviews");
    assert.equal(user, ADMIN);
    console.log(base + ": failed logout is safe; valid admin login restores deep link");

    await page.goto(base + ROOT);
    await heading("Dashboard Overview").waitFor();
    assertPath(ROOT);

    user = MEMBER;
    await checkSwitch(CREATE, "Create administrator");
    await switchButton.click();
    await heading("Administrator login").waitFor();
    await page.getByLabel("Email address").fill(ADMIN.email);
    await page.locator('input[autocomplete="current-password"]').fill("FictionalPassword123!");
    await page.getByRole("button", { name: "Secure login" }).click();
    await heading("Create administrator").waitFor();
    assertPath(CREATE);
    await page.getByLabel("Email address").fill("new-admin@example.test");
    for (const input of await page.locator('input[autocomplete="new-password"]').all()) await input.fill("FictionalPassword123!");
    await page.getByRole("button", { name: "Create administrator", exact: true }).click();
    await heading("Administrator created").waitFor();
    assert(calls.some(c => c.path === "/admin/accounts" && c.method === "POST" && c.user === "ADMIN"));
    assert(!calls.some(c => c.path === "/admin/setup"));
    assert.deepEqual(errors, []);
    console.log(base + ": create administrator resumes after authorized login and uses protected accounts API");
    await page.close();
  }
} finally {
  await browser.close();
}
