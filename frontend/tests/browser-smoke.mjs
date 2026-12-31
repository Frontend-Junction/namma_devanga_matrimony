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
        numericValue: ["siblingCounts", "marriedSiblingCounts"].includes(
          spec.group,
        )
          ? 0
          : spec.group === "ageOptions"
            ? 26
            : spec.group === "heightOptions"
              ? 64
              : undefined,
        code: spec.group === "genders" ? "MALE_GROOM" : "SAMPLE",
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
  if (p === "/auth/admin/login-policy") return respond({ requiresTotp: false });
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
    return respond({
      simulated: true,
      resendAfterSeconds: 60,
      expiresAt: new Date(Date.now() + 300000).toISOString(),
    });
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
  await check(
    "Navbar jumps to sections and scroll updates the active tab",
    async () => {
      await page.locator(".bio-wizard").waitFor();
      const nav = page.getByRole("navigation", { name: "Main navigation" });
      await nav
        .getByRole("button", { name: "Create Biodata", exact: true })
        .click();
      await page.waitForFunction(() => location.hash === "#create-biodata");
      await page.waitForFunction(
        () =>
          document
            .querySelector("nav [aria-current=location]")
            ?.textContent.trim() === "Create Biodata",
      );
      await page.waitForFunction(
        () =>
          Math.abs(
            document.getElementById("create-biodata").getBoundingClientRect()
              .top -
              (document.getElementById("main-navbar").offsetHeight || 80),
          ) < 8,
      );
      await page.evaluate(() =>
        window.scrollTo({
          top:
            document.getElementById("about").getBoundingClientRect().top +
            window.scrollY -
            80,
          behavior: "instant",
        }),
      );
      await page.waitForFunction(
        () =>
          document
            .querySelector("nav [aria-current=location]")
            ?.textContent.trim() === "About",
      );
      await page.waitForFunction(() => location.hash === "#about");
      await page.reload();
      await page.waitForFunction(() => location.hash === "#about" &&
        document.querySelector("nav [aria-current=location]")?.textContent.trim() === "About" &&
        Math.abs(document.getElementById("about").getBoundingClientRect().top -
          document.getElementById("main-navbar").offsetHeight) < 8);
      await nav
        .getByRole("button", { name: "Create Biodata", exact: true })
        .click();
      await page.waitForFunction(() => location.hash === "#create-biodata");
      await page.goBack();
      await page.waitForFunction(() => location.hash === "#about" &&
        document.querySelector("nav [aria-current=location]")?.textContent.trim() === "About");
      await page.goForward();
      await page.waitForFunction(() => location.hash === "#create-biodata" &&
        document.querySelector("nav [aria-current=location]")?.textContent.trim() === "Create Biodata");
    },
  );
  await check("Manual scroll changes hash without snapping; immediate refresh restores draft", async () => {
    const wizard = page.locator(".ndm-wizard");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Home", exact: true }).click();
    const before = await page.evaluate(() => history.length);
    const target = await page.evaluate(() => {
      const y = document.getElementById("create-biodata").getBoundingClientRect().top + window.scrollY + 220;
      window.scrollTo({ top: y, behavior: "instant" });
      return y;
    });
    await page.waitForFunction(() => location.hash === "#create-biodata" &&
      document.querySelector("nav [aria-current=location]")?.textContent.trim() === "Create Biodata");
    assert.equal(await page.evaluate(() => history.length), before);
    assert.ok(Math.abs(await page.evaluate(() => window.scrollY) - target) < 8);
    await wizard.locator("#bio-fullName").fill("Draft Applicant");
    await wizard.locator("#bio-profileFor").selectOption({ index: 1 });
    const selection = await wizard.locator("#bio-profileFor").inputValue();
    await wizard.locator("#bio-email").fill("draft@example.test");
    await page.reload();
    await page.waitForFunction(() => location.hash === "#create-biodata" &&
      document.querySelector("nav [aria-current=location]")?.textContent.trim() === "Create Biodata");
    await wizard.locator("#bio-fullName").waitFor();
    assert.equal(await wizard.locator("#bio-fullName").inputValue(), "Draft Applicant");
    assert.equal(await wizard.locator("#bio-profileFor").inputValue(), selection);
    assert.equal(await wizard.locator("#bio-email").inputValue(), "draft@example.test");
    assert.ok(await wizard.getByText(/Please verify your mobile and email again/).isVisible());
    page.once("dialog", (dialog) => dialog.accept());
    await wizard.getByRole("button", { name: "Clear form" }).click();
    assert.equal(await wizard.locator("#bio-fullName").inputValue(), "");
    assert.equal(await page.evaluate(() => sessionStorage.getItem("ndm.biodata-draft.v1")), null);
  });
  await check("Biodata uses server masters and terminal OTP flow", async () => {
    const wizard = page.locator(".ndm-wizard");
    if (process.env.UI_SCREENSHOT_PATH) {
      await wizard.evaluate((el) =>
        el.scrollIntoView({ block: "start", behavior: "instant" }),
      );
      await page.screenshot({ path: process.env.UI_SCREENSHOT_PATH });
    }
    await wizard
      .getByRole("button", { name: "Education", exact: true })
      .click();
    await wizard.getByText("This field is required.").first().waitFor();
    assert.equal(await wizard.locator("#bio-bedagu").count(), 0);
    await wizard.locator("#bio-mobile").fill("9876543210");
    await wizard.locator("#bio-email").fill("newmember@example.test");
    for (const channel of ["mobile", "email"]) {
      const field = wizard
        .locator(".bio-contact")
        .filter({ has: page.locator("#bio-" + channel) });
      await field
        .getByRole("button", { name: "Send OTP", exact: true })
        .click();
      assert.ok(
        await field.getByRole("button", { name: /Resend in/ }).isDisabled(),
      );
      await field.getByLabel(channel + " OTP").fill("123456");
      await field.getByRole("button", { name: "Verify OTP" }).click();
      await field
        .getByText("Verified (development)", { exact: true })
        .waitFor();
    }
    assert.ok(
      (await wizard.getByText("Restart contact verification").count()) === 0,
    );
  });
  await check(
    "Five-step validation, optional sub-caste and successful reset",
    async () => {
      const wizard = page.locator(".ndm-wizard");
      const sel = async (key) => {
        await wizard
          .locator("#bio-" + key + " option")
          .nth(1)
          .waitFor({ state: "attached" });
        await wizard.locator("#bio-" + key).selectOption({ index: 1 });
      };
      for (const key of [
        "profileFor",
        "caste",
        "maritalStatus",
        "height",
        "motherTongue",
        "rashi",
        "nativeState",
        "nativeDistrict",
      ])
        await sel(key);
      await wizard.locator('input[name="gender"]').first().check();
      await wizard.locator('input[name="physicalStatus"]').first().check();
      for (const key of ["eatingHabits","smokingHabits","drinkingHabits"])
        await wizard.locator('input[name="' + key + '"]').first().check();
      await wizard.locator("#bio-fullName").fill("Fictional Example");
      await wizard.locator("#bio-dateOfBirth").fill("2008-01-01");
      await wizard.getByText("Time of birth not known").click();
      await wizard.locator("#bio-placeOfBirth").fill("Bengaluru");
      await wizard.locator("#bio-currentCity").fill("Bengaluru");
      await wizard
        .locator("#bio-aboutMe")
        .fill(
          "This is a fictional profile used for the automated test of the biodata form.",
        );
      await wizard.getByRole("button", { name: "Next →" }).click();
      await wizard.getByText(/Minimum age: 21 years/).waitFor();
      await wizard.locator("#bio-dateOfBirth").fill("1995-01-01");
      await wizard.getByRole("button", { name: "Next →" }).click();
      await wizard
        .getByRole("heading", { name: "Education & career", exact: true })
        .waitFor();
      await sel("education");
      await sel("employmentStatus");
      await wizard.getByRole("button", { name: "Next →" }).click();
      assert.ok(await wizard.locator("#bio-error-annualIncome").isVisible());
      assert.ok(await wizard.locator("#bio-error-course").isVisible());
      assert.ok(
        await wizard.locator("#bio-error-employmentSector").isVisible(),
      );
      await sel("annualIncome");
      await sel("employmentSector");
      await sel("course");
      await sel("occupationId");
      await wizard.getByRole("button", { name: "Next →" }).click();
      await wizard.locator("#bio-fatherBedagu").fill("Fictional");
      await wizard.locator("#bio-motherBedagu").fill("Fictional");
      await wizard.getByRole("button", { name: "Next →" }).click();
      await sel("partnerQualifications"); await sel("partnerCourses"); await sel("partnerOccupations");
      await wizard.getByRole("button", { name: "Next →" }).click();
      await wizard.locator("input[type=file]").setInputFiles({
        name: "fixture.png",
        mimeType: "image/png",
        buffer: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Vb8sAAAAASUVORK5CYII=",
          "base64",
        ),
      });
      await wizard.locator("#bio-password").fill("TestingPassword123");
      await wizard.locator("#bio-confirmPassword").fill("TestingPassword123");
      const stored = await page.evaluate(() => sessionStorage.getItem("ndm.biodata-draft.v1"));
      const savedValues = JSON.parse(stored).values;
      assert.equal(savedValues.fullName, "Fictional Example");
      assert.equal(savedValues.fatherBedagu, "Fictional");
      for (const key of ["password", "confirmPassword", "mobileOtp", "emailOtp", "registrationToken", "photos", "consent"])
        assert.equal(Object.hasOwn(savedValues, key), false);
      assert.doesNotMatch(stored, /TestingPassword123|fixture.png/);
      await page.reload();
      await wizard.locator("#bio-fullName").waitFor();
      assert.equal(await wizard.locator("#bio-fullName").inputValue(), "Fictional Example");
      assert.equal(await wizard.getByText("Not verified", { exact: true }).count(), 2);
      // Re-verify contacts, then jump forward with all restored ordinary fields.
      for (const channel of ["mobile", "email"]) {
        const field = wizard.locator(".bio-contact").filter({ has: page.locator("#bio-" + channel) });
        await field.getByRole("button", { name: "Send OTP", exact: true }).click();
        await field.getByLabel(channel + " OTP").fill("123456");
        await field.getByRole("button", { name: "Verify OTP" }).click();
        await field.getByText("Verified (development)", { exact: true }).waitFor();
      }
      await wizard.getByRole("button", { name: "Family", exact: true }).click();
      assert.equal(await wizard.locator("#bio-fatherBedagu").inputValue(), "Fictional");
      await wizard.getByRole("button", { name: "Photo & submit", exact: true }).click();
      await wizard.locator("#bio-password").waitFor();
      assert.equal(await wizard.locator("#bio-password").inputValue(), "");
      assert.equal(await wizard.locator("#bio-confirmPassword").inputValue(), "");
      await wizard.locator("input[type=file]").setInputFiles({
        name: "fixture.png", mimeType: "image/png",
        buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Vb8sAAAAASUVORK5CYII=", "base64"),
      });
      await wizard.locator("#bio-password").fill("TestingPassword123");
      await wizard.locator("#bio-confirmPassword").fill("TestingPassword123");
      assert.equal(await wizard.locator("#bio-consent").isChecked(), false);
      await wizard.locator("#bio-consent").check();
      await wizard.getByRole("button", { name: "Finish biodata →" }).click();
      await text("Biodata submitted successfully");
      await wizard.locator("#bio-fullName").waitFor();
      assert.equal(await wizard.locator("#bio-fullName").inputValue(), "");
      assert.equal(await page.evaluate(() => sessionStorage.getItem("ndm.biodata-draft.v1")), null);
      assert.ok(
        calls.some(([m, p]) => m === "POST" && p === "/biodata/register"),
      );
    },
  );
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
