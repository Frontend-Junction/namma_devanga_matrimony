// Contract-shaped mocked API. Does not modify a real database or send messages/payment.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { sections } from "../src/integration/profileSchema.js";
const base = process.env.UI_TEST_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 960 } });
const errors = [],
  calls = [];
page.on("pageerror", (e) => errors.push(e.message));
let member = null,
  approved = false,
  favorite = false,
  interest = false;
const actor = (role) => ({
  accessToken: "fixture-token-" + role,
  user: {
    userId: role === "ADMIN" ? "1" : "2",
    role,
    email: role === "ADMIN" ? "admin@example.test" : "member@example.test",
    fullName: "Test Member",
    matrimonyId: "NDM00000001",
  },
  sessionExpiresAt: "2030-01-01",
});
const groups = {};
let optionId = 1;
for (const spec of sections.flat().filter((s) => s.group && !s.parent)) {
  if (!groups[spec.group])
    groups[spec.group] = [
      {
        id: optionId++,
        label:
          spec.group === "castes"
            ? "Devanga"
            : spec.group === "genders"
              ? "Female"
              : spec.group === "heightOptions"
                ? "5 ft 4 in"
                : spec.group === "states"
                  ? "Karnataka"
                  : spec.group === "qualifications"
                    ? "Bachelor degree"
                    : "Sample " + spec.group,
        numericValue:
          spec.group === "ageOptions"
            ? 26
            : spec.group === "heightOptions"
              ? 64
              : undefined,
        requiresOther: false,
      },
    ];
}
const profile = {
  matrimonyId: "NDM00000002",
  fullName: "Sample Candidate",
  age: 26,
  height: "5 ft 4 in",
  caste: "Devanga",
  currentCity: "Bengaluru",
  education: "Bachelor degree",
  occupation: "Software engineer",
  gender: "Female",
  approvalStatus: "PENDING",
  accountStatus: "ACTIVE",
  createdAt: "2026-12-20",
};
const own = {
  matrimonyId: "NDM00000001",
  revision: "1",
  approvalStatus: "APPROVED",
  accountStatus: "ACTIVE",
  values: {
    fullName: "Test Member",
    email: "member@example.test",
    mobile: "+919876543210",
    dateOfBirth: "1995-01-01",
    timeOfBirth: "unknown",
  },
  labels: {},
  photos: [],
  contacts: {},
};
const plans = [
  ["THREE_MONTHS", "Sangama", 89900, 50, 3],
  ["SIX_MONTHS", "Bandhana", 149900, 100, 6],
  ["ONE_YEAR", "Anubandha", 199900, 200, 12],
  ["UNTIL_MARRIED", "Shubha Vivaha", 299900, 350, null],
].map(([planCode, displayName, pricePaise, contactLimit, durationMonths]) => ({
  planCode,
  displayName,
  pricePaise,
  priceInr: pricePaise / 100,
  contactLimit,
  durationMonths,
  validityType: durationMonths ? "MONTHS" : "UNTIL_MARRIED",
  validityLabel: durationMonths ? durationMonths + " months" : "Till you marry",
  description: { intro: "Find your partner.", highlights: [] },
  benefits: ["Unlimited profile visits", "Unlimited interests sent"],
  purchaseAvailable: false,
  isPublished: true,
  sortOrder: 1,
  catalogVersion: "1",
}));
const membership = {
  status: "FREE",
  plan: { displayName: "Free membership", validityLabel: "Free" },
  usage: { contacts: { used: 0, limit: 0, remaining: 0 } },
  contactSharingEnabled: true,
};
const paged = (key, rows) => ({
  [key]: rows,
  page: 1,
  pageSize: 12,
  total: rows.length,
});
await page.route("**/api/v1/**", async (route) => {
  const req = route.request(),
    u = new URL(req.url()),
    p = u.pathname.slice(7),
    m = req.method(),
    body = req.headers()["content-type"]?.includes("application/json")
      ? req.postDataJSON()
      : null;
  calls.push([m, p]);
  const headers = {
    "access-control-allow-origin": base,
    "access-control-allow-credentials": "true",
    "access-control-allow-headers":
      "x-ndm-client,authorization,content-type,idempotency-key",
    "access-control-allow-methods": "GET,POST,PUT,DELETE,PATCH,OPTIONS",
  };
  const respond = (data, status = 200) =>
    route.fulfill({
      status,
      headers,
      contentType: "application/json",
      body: JSON.stringify(
        status >= 400
          ? {
              success: false,
              message: "Test session unavailable.",
              code: "INVALID_SESSION",
            }
          : { success: true, data },
      ),
    });
  if (m === "OPTIONS") return route.fulfill({ status: 204, headers });
  if (p === "/auth/refresh")
    return member ? respond(actor(member)) : respond(null, 401);
  if (p === "/auth/login" || p === "/auth/admin/login") {
    member = p.endsWith("admin/login") ? "ADMIN" : "MEMBER";
    return respond(actor(member));
  }
  if (p === "/auth/logout") {
    member = null;
    return respond(null);
  }
  if (p === "/masters") return respond(groups);
  if (p.endsWith("/districts") || p.endsWith("/courses"))
    return respond({
      options: [{ id: 999, label: "Sample dependent option" }],
    });
  if (p === "/otp/session")
    return respond({ registrationToken: "a".repeat(43) });
  if (p === "/otp/send")
    return respond({ simulated: true, resendAfterSeconds: 0 });
  if (p === "/otp/verify")
    return respond({
      verified: true,
      verificationMode: "DEV",
      realContactVerified: false,
    });
  if (p === "/biodata/register") {
    assert.match(req.postData() || "", /name="biodata"/);
    return respond(
      { matrimonyId: "NDM00000003", approvalStatus: "PENDING" },
      201,
    );
  }
  if (p === "/members/me/profile") return respond(own);
  if (p === "/members/membership") return respond(membership);
  if (p === "/members/membership/plans")
    return respond({ plans, purchaseAvailable: false });
  if (p === "/members/membership/history")
    return respond(paged("subscriptions", []));
  if (p === "/members/membership/lifecycle")
    return respond({ closure: { eligible: false, history: [] } });
  if (p === "/members/me/saved-search")
    return respond({ criteria: {}, updatedAt: null });
  if (p === "/members/relationships")
    return respond({
      relationships: [
        {
          matrimonyId: profile.matrimonyId,
          isFavorite: favorite,
          interest: interest
            ? { interestId: "1", status: "PENDING", direction: "SENT" }
            : null,
        },
      ],
    });
  if (p === "/members/favorites/" + profile.matrimonyId) {
    favorite = m === "PUT";
    return respond({});
  }
  if (p === "/members/interests" && m === "POST") {
    interest = true;
    return respond({});
  }
  if (p === "/members/favorites")
    return respond(
      paged(
        "favorites",
        favorite
          ? [
              {
                matrimonyId: profile.matrimonyId,
                available: true,
                profile,
                isFavorite: true,
              },
            ]
          : [],
      ),
    );
  if (p.startsWith("/members/interests/"))
    return respond(paged("interests", []));
  if (
    p === "/members/profiles" ||
    p === "/members/search" ||
    p === "/members/matches"
  )
    return respond(paged("profiles", [profile]));
  if (p === "/members/profiles/" + profile.matrimonyId)
    return respond({ ...profile, photos: [], contactSharingEnabled: true });
  if (p === "/payments/options")
    return respond({ purchaseAvailable: false, environment: "disabled" });
  if (p === "/payments/orders")
    return respond({ orders: [], nextCursor: null });
  if (p === "/admin/setup" || p === "/admin/accounts")
    return respond({ role: "ADMIN", email: body?.email }, 201);
  if (p === "/admin/operations/dashboard")
    return respond({
      calculatedAt: "2026-12-30",
      metrics: {
        profiles: {
          total: 125,
          pending: approved ? 0 : 1,
          approved: 124,
          rejected: 0,
        },
        subscriptions: { active: 20, expiringNext7Days: 2 },
        payments: { paid: 20, pending: 1, review: 0, refunded: 0 },
        pendingClosures: 1,
        suspendedMembers: 0,
      },
    });
  if (p === "/admin/profiles")
    return respond(
      paged("profiles", [
        { ...profile, approvalStatus: approved ? "APPROVED" : "PENDING" },
      ]),
    );
  if (p === "/admin/profiles/" + profile.matrimonyId)
    return respond({
      ...profile,
      approvalStatus: approved ? "APPROVED" : "PENDING",
      values: { fullName: profile.fullName },
      labels: {},
      photos: [],
      contacts: { emailVerificationMode: "DEV", mobileVerificationMode: "DEV" },
      history: [],
    });
  if (p.endsWith("/review")) {
    approved = body?.decision === "APPROVED";
    return respond({ approvalStatus: "APPROVED" });
  }
  if (p === "/admin/operations/plans") return respond({ plans });
  if (p.startsWith("/admin/operations/") || p === "/admin/enquiries")
    return respond({ items: [], nextCursor: null });
  if (p === "/contact") return respond({ enquiryId: "123" }, 201);
  return respond({}, 404);
});
let count = 0;
async function check(name, fn) {
  await fn();
  count++;
  console.log("PASS " + name);
}
async function text(t) {
  await page
    .getByText(t, { exact: true })
    .filter({ visible: true })
    .first()
    .waitFor({ timeout: 12000 });
}
async function goto(path) {
  await page.goto(base + path);
}
try {
  await check("Public home renders; no administrator link", async () => {
    await goto("/");
    await text("Fill Your Biodata");
    assert.equal(
      await page
        .locator(
          'a[href*="adminDashboard"],a[href*="create-nammaDevanga-admin"]',
        )
        .count(),
      0,
    );
  });
  await check("Biodata uses server masters and terminal OTP flow", async () => {
    const wizard = page.locator(".ndm-wizard");
    await wizard.getByLabel(/Mobile \/ WhatsApp/).fill("9876543210");
    await wizard.getByLabel(/Email address/).fill("newmember@example.test");
    const mobile = wizard
        .locator(".ndm-verify")
        .filter({ hasText: "Mobile / WhatsApp" }),
      email = wizard
        .locator(".ndm-verify")
        .filter({ hasText: "Email address" });
    for (const field of [mobile, email]) {
      await field
        .getByRole("button", { name: "Send OTP", exact: true })
        .click();
      await field.getByPlaceholder("6-digit OTP").fill("123456");
      await field.getByRole("button", { name: "Verify", exact: true }).click();
      await field
        .getByText("Verified (development)", { exact: true })
        .waitFor();
    }
    assert.ok(calls.some(([m, p]) => m === "POST" && p === "/otp/verify"));
  });
  await check("Complete five-step registration sends one multipart payload", async () => {
    const form=page.locator(".ndm-wizard-body");
    async function fillRequired() {
      const selects=form.locator("select[required]");
      for(let i=0;i<await selects.count();i++)await selects.nth(i).selectOption({index:1});
      const inputs=form.locator("input[required]:not([type=checkbox])");
      for(let i=0;i<await inputs.count();i++){
        const f=inputs.nth(i);
        if(await f.inputValue())continue;
        const t=await f.getAttribute("type");
        await f.fill(t==="date"?"1995-01-01":t==="time"?"12:30":"Fictional Test Member");
      }
      for(const el of await form.locator("textarea[required]").all())await el.fill("This is a fictional profile created only for automated testing of the registration form.");
    }
    for(let step=0;step<4;step++){await fillRequired();await form.getByRole("button",{name:"Next step"}).click();}
    await form.locator("input[type=file]").setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Vb8sAAAAASUVORK5CYII=","base64")});
    await form.locator('input[autocomplete="new-password"]').nth(0).fill("TestingPassword123");
    await form.locator('input[autocomplete="new-password"]').nth(1).fill("TestingPassword123");
    await form.locator("input[type=checkbox][required]").check();
    await form.getByRole("button",{name:"Submit for admin review"}).click();
    await text("Biodata submitted successfully");
    assert.ok(calls.some(([m,p])=>m==="POST"&&p==="/biodata/register"));
  });
  await check(
    "Public direct admin route displays login, not admin data",
    async () => {
      await goto("/nammaDevanaga-adminDashboard");
      await text("Administrator login");
      assert.equal(
        await page.getByText("Dashboard Overview", { exact: true }).count(),
        0,
      );
    },
  );
  await check(
    "Create admin route has no private setup-code input",
    async () => {
      await goto("/create-nammaDevanga-admin");
      await text("Create administrator");
      assert.equal(await page.getByText("Private setup code").count(), 0);
      await page.getByLabel("Email address").fill("new@example.test");
      await page
        .locator(
          'input[autocomplete="current-password"],input[autocomplete="new-password"]',
        )
        .first()
        .fill("LongTestPwd123");
      await page
        .locator('input[autocomplete="new-password"]')
        .nth(1)
        .fill("LongTestPwd123");
      await page
        .getByRole("button", { name: "Create administrator", exact: true })
        .click();
      await text("Administrator created");
    },
  );
  await check("Protected member route redirects to login", async () => {
    await goto("/dashboard");
    await text("Welcome back");
    assert.match(page.url(), /\/login/);
  });
  await check("Member signs in, dashboard uses API", async () => {
    await page.getByLabel("Email address").fill("member@example.test");
    await page
      .locator(
        'input[autocomplete="current-password"],input[autocomplete="new-password"]',
      )
      .first()
      .fill("Password123");
    await page
      .getByRole("button", { name: "Member Login", exact: true })
      .click();
    await text("My Dashboard");
    await text("Test Member");
  });
  await check("Member reload keeps authenticated session", async () => {
    await page.reload();
    await text("Test Member");
  });
  await check("Member cannot enter admin route", async () => {
    await goto("/nammaDevanaga-adminDashboard");
    await text("My Dashboard");
    assert.match(page.url(), /\/dashboard$/);
  });
  await check(
    "Four configured prices displayed; disabled payment cannot create an order",
    async () => {
      await goto("/membership-plans");
      await page
        .getByRole("heading", { name: "Shubha Vivaha", exact: true })
        .waitFor();
      assert.equal(
        await page.getByRole("button", { name: "Pay Now" }).count(),
        4,
      );
      assert.equal(
        await page
          .getByRole("button", { name: "Pay Now" })
          .first()
          .isDisabled(),
        true,
      );
    },
  );
  await check("Browse loads DB contract and can save favorite", async () => {
    await goto("/dashboard/browse-profiles");
    await text("Sample Candidate");
    await page.getByRole("button", { name: "Add favorite" }).click();
    await page.getByRole("button", { name: "Remove favorite" }).waitFor();
  });
  await check(
    "Favorites lists saved candidate and profile detail opens",
    async () => {
      await goto("/dashboard/favorites");
      await text("Sample Candidate");
      await page
        .getByRole("button", { name: "View profile", exact: true })
        .click();
      await page.getByRole("dialog").waitFor();
      await page.getByRole("button", { name: "Close", exact: true }).click();
    },
  );
  await check("Sign out and administrator login", async () => {
    await page
      .getByRole("button", { name: "Logout", exact: true })
      .first()
      .click();
    await text("Welcome back");
    await goto("/nammaDevanaga-adminDashboard");
    await page.getByLabel("Email address").fill("admin@example.test");
    await page
      .locator(
        'input[autocomplete="current-password"],input[autocomplete="new-password"]',
      )
      .first()
      .fill("Password123");
    await page.getByRole("button", { name: "Secure login" }).click();
    await text("Dashboard Overview");
    await text("125");
    if (process.env.ADMIN_SCREENSHOT)
      await page.screenshot({
        path: process.env.ADMIN_SCREENSHOT,
        fullPage: true,
      });
  });
  await check(
    "Admin can review and approve through the real API shape",
    async () => {
      await page.getByRole("link", { name: "Profile Reviews" }).click();
      await text("Sample Candidate");
      await page
        .getByRole("button", { name: "Review", exact: true })
        .first()
        .click();
      await page.getByRole("dialog").waitFor();
      page.once("dialog", (d) => d.accept());
      await page.getByRole("button", { name: "Approve profile" }).click();
      await text("APPROVED");
      assert.equal(approved, true);
    },
  );
  await check(
    "Admin memberships, transactions, audit and enquiries render",
    async () => {
      for (const label of [
        "Memberships",
        "Transactions",
        "Audit & Activity",
        "Contact Enquiries",
      ]) {
        await page.getByRole("link", { name: label, exact: true }).click();
        await page.getByRole("heading", { name: label, exact: true }).waitFor();
      }
    },
  );
  await check(
    "Mobile layout has no page-level horizontal overflow",
    async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await goto("/nammaDevanaga-adminDashboard");
      await text("Dashboard Overview");
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 1,
        ),
      );
    },
  );
  assert.deepEqual(errors, []);
  console.log(count + " browser smoke checks passed; no uncaught page errors.");
} catch (e) {
  console.error("Current URL:", page.url());
  console.error(
    "Visible text:",
    (await page.locator("body").innerText()).slice(0, 1800),
  );
  console.error("Browser errors:", errors);
  throw e;
} finally {
  await browser.close();
}
