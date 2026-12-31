// Run with development and built preview servers running, not a real backend.
import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ["--no-sandbox"],
});
try {
  for (const [base, production] of [
    [process.env.DEV_UI_URL || "http://localhost:5173", false],
    [process.env.PROD_UI_URL || "http://localhost:4173", true],
  ]) {
    const page = await browser.newPage();
    await page.route("**/api/v1/**", async (route) => {
      const url = new URL(route.request().url());
      const headers = {
        "Access-Control-Allow-Origin": new URL(base).origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Headers": "X-NDM-Client, Content-Type, Authorization",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      };
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (url.pathname.endsWith("/login-policy")) return route.fulfill({ status: 200, headers, json: { success: true, data: { requiresTotp: false } } });
      return route.fulfill({ status: 403, headers, json: { success: false, code: "SETUP_DISABLED", message: "Configure ADMIN_BOOTSTRAP_CODE in backend/.env; secret SQL path" } });
    });
    await page.goto(base + "/create-nammaDevanga-admin");
    if (production) {
      await page.getByRole("heading", { name: "Administrator login" }).waitFor();
      assert.equal(await page.getByRole("heading", { name: "Create administrator" }).count(), 0);
    } else {
      await page.getByRole("heading", { name: "Create administrator" }).waitFor();
      await page.getByLabel("Email address").fill("admin@example.test");
      await page.locator('input[autocomplete="new-password"]').nth(0).fill("TestingPassword123");
      await page.locator('input[autocomplete="new-password"]').nth(1).fill("TestingPassword123");
      await page.getByRole("button", { name: "Create administrator", exact: true }).click();
      await page.getByText("Unable to create administrator. Please contact your system administrator for assistance.", { exact: true }).waitFor();
    }
    assert.doesNotMatch(await page.locator("body").innerText(), /ADMIN_BOOTSTRAP_CODE|backend\/\.env|secret SQL path|SETUP_DISABLED/);
    await page.goto(base + "/nammaDevanaga-adminDashboard");
    await page.getByRole("heading", { name: "Administrator login" }).waitFor();
    await page.getByLabel("Email address").fill("admin@example.test");
    await page.locator('input[autocomplete="current-password"]').fill("TestingPassword123");
    await page.locator('form button[type="submit"]').click();
    await page.getByText("Unable to sign in. Please try again or contact your system administrator.", { exact: true }).waitFor();
    assert.doesNotMatch(await page.locator("body").innerText(), /ADMIN_BOOTSTRAP_CODE|backend\/\.env|secret SQL path|SETUP_DISABLED/);
    await page.close();
    console.log((production ? "Production preview" : "Development") + ": administrator errors sanitized");
  }
} finally { await browser.close(); }
