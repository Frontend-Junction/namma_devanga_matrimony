// Focused UI regression. API fixtures are fictional; there is no backend,
// actual payment, real account, or member data involved.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = process.env.UI_TEST_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [], calls = [], mutations = [];
page.on("pageerror", e => errors.push(e.message));
let paid = false, failMembership = false, loggedOut = false;
let closure = [];
const orderId = "ndm_" + "a".repeat(32);
const order2 = "ndm_" + "b".repeat(32);
const profile = {
  matrimonyId: "NDM00000001", revision: "1", approvalStatus: "APPROVED",
  accountStatus: "ACTIVE", values: { fullName: "Example Member", email: "member@example.test" },
  photos: [], labels: {}, contacts: {},
};
const actor = { accessToken: "fixture-token", user: { userId: "1", role: "MEMBER", fullName: "Example Member", matrimonyId: profile.matrimonyId, email: "member@example.test" }, sessionExpiresAt: "2030-01-01" };
const currentPlan = () => paid
  ? { status: "ACTIVE", plan: { displayName: "Anubandha Premium Membership", validityLabel: "12 months" }, usage: { contacts: { used: 8, limit: 100, remaining: 92 } }, endsAt: "2027-12-30T00:00:00Z", contactSharingEnabled: paid }
  : { status: "FREE", plan: { displayName: "Free membership", validityLabel: "Free membership" }, usage: { contacts: { used: 0, limit: 0, remaining: 0 } }, contactSharingEnabled: paid };
const orders = id => ({orderId:id,planName:"Anubandha Premium Membership",amountPaise:199900,createdAt:"2026-12-30T00:00:00Z",status:"PAID",environment:"test",isTestPayment:true,transactions:[]});
await page.route("**/api/v1/**", async route => {
  const req = route.request(), u = new URL(req.url()), p = u.pathname.slice(7), m = req.method();
  const headers = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "access-control-allow-headers": "x-ndm-client,authorization,content-type,idempotency-key", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
  if (m === "OPTIONS") return route.fulfill({status:204,headers});
  calls.push([m,p+u.search]);
  const send = (data,status=200) => route.fulfill({status,headers,contentType:"application/json",body:JSON.stringify(status<400?{success:true,data}:{success:false,message:"Fixture error."})});
  if (p === "/auth/refresh") return loggedOut ? send(null,401) : send(actor);
  if (p === "/auth/logout" && m === "POST") { loggedOut=true; return send({}); }
  if (p === "/members/me/profile") return send(profile);
  if (p === "/members/membership") return failMembership ? send(null,503) : send(currentPlan());
  if (p === "/members/favorites") return send({favorites:[],total:paid?4:0,page:1,pageSize:1});
  if (p === "/members/interests/received") return send({interests:[],total:paid?3:0,page:1,pageSize:1});
  if (p === "/members/membership/history") return send({subscriptions:paid?[{subscriptionId:"1",...currentPlan(),startsAt:"2026-12-30T00:00:00Z"}]:[],total:paid?1:0});
  if (p === "/members/membership/lifecycle") return send({closure:{eligible:paid&&!closure.length,history:closure}});
  if (p === "/members/membership/lifecycle/closure-requests" && m === "POST") {
    const body = req.postDataJSON(); mutations.push([m,p,body]); closure=[{requestId:"1",reason:body.reason,status:"PENDING"}]; return send({requestId:"1"},202);
  }
  if (p === "/payments/orders") return send({orders:paid?[orders(u.searchParams.has("cursor")?order2:orderId)]:[],nextCursor:paid&&!u.searchParams.has("cursor")?"next-cursor":null});
  if (p.startsWith("/payments/orders/")) return send(orders(p.split("/").at(-1)));
  if (p === "/members/membership/plans") return send({plans:[],purchaseAvailable:false});
  if (p === "/payments/options") return send({purchaseAvailable:false,environment:"disabled"});
  if (p === "/masters") return send({});
  if (p === "/members/me/saved-search") return send({criteria:{}});
  if (p === "/members/matches" || p === "/members/profiles") return send({profiles:[],total:0,page:1,pageSize:12});
  if (p === "/members/interests/sent") return send({interests:[],total:0,page:1,pageSize:12});
  return send(null,404);
});
const dashboard = page.locator(".ndm-dashboard");
const go = async () => {
  await page.goto(base+"/dashboard");
  await dashboard.getByRole("button",{name:"View my profile",exact:true}).waitFor();
};
const stats = () => dashboard.locator(".ndm-stat-value").allTextContents();
try {
  await go();
  await dashboard.getByRole("heading",{name:"Free membership",exact:true}).waitFor();
  await dashboard.getByText("No paid subscriptions yet.",{exact:true}).waitFor();
  await dashboard.getByText("No payment transactions yet.",{exact:true}).waitFor();
  assert.deepEqual(await stats(),["Free membership","0","0","0","0"]);
  assert.equal(await dashboard.locator(".ndm-dashboard-credits .ndm-progress span").evaluate(e=>e.style.width),"0%");
  assert.equal(await dashboard.locator(".ndm-dashboard-plan").getByText("Free membership",{exact:true}).count(),1);
  console.log("PASS free plan and zero values stay accurate; histories preserve empty state");
  const desktopNav=page.getByRole("navigation",{name:"Member navigation",exact:true});
  const mobileNav=page.locator("#member-mobile-navigation");
  const toggle=page.locator(".member-navbar-toggle");
  const labels=["Home","Browse Profiles","My Dashboard","Matches","Favorites","Interests","Membership Plans"];
  for (const width of [1920,1536,1440,1366,1280,1152,1024]) {
    await page.setViewportSize({width,height:900});
    await desktopNav.waitFor({state:"visible"});
    assert.equal(await toggle.isVisible(),false,"desktop toggle visible at "+width);
    assert.equal(await desktopNav.getByRole("link").count(),7);
    for (const name of labels) assert.ok(await desktopNav.getByRole("link",{name,exact:true}).isVisible());
    assert.ok(await desktopNav.getByRole("button",{name:"Logout",exact:true}).isVisible());
    assert.equal(await desktopNav.getByRole("link",{name:"My Dashboard",exact:true}).getAttribute("aria-current"),"page");
    const geometry=await page.locator(".member-navbar-inner").evaluate(el=>{
      const bounds=el.getBoundingClientRect(),brand=el.querySelector(".member-navbar-brand"),nav=el.querySelector(".member-navbar-desktop"),b=brand.getBoundingClientRect(),n=nav.getBoundingClientRect();
      return {overflow:el.scrollWidth>el.clientWidth+1,overlap:b.right>n.left+1,navOutside:n.right>bounds.right+1||n.left<bounds.left-1,brandOutside:b.top<bounds.top-1||b.bottom>bounds.bottom+1,clipped:[...brand.querySelectorAll("span")].some(v=>v.scrollWidth>v.clientWidth+1)};
    });
    assert.ok(Object.values(geometry).every(v=>!v),"navbar layout at "+width+": "+JSON.stringify(geometry));
    if(process.env.UI_PREVIEW_DIR&&[1280,1024].includes(width))await page.screenshot({path:process.env.UI_PREVIEW_DIR+"/navbar-"+width+".png"});
  }
  console.log("PASS full desktop navbar, active tab, no clipping/overlap at 1024–1920px");
  for (const width of [1023,820,768,430,390,320]) {
    await page.setViewportSize({width,height:850});
    await toggle.waitFor({state:"visible"});
    assert.equal(await desktopNav.isVisible(),false);
    const overflow=await page.locator(".member-navbar-inner").evaluate(el=>el.scrollWidth>el.clientWidth+1);
    assert.equal(overflow,false,"mobile navbar overflow at "+width);
    await toggle.click();
    await mobileNav.waitFor({state:"visible"});
    assert.equal(await toggle.getAttribute("aria-expanded"),"true");
    for(const name of labels) assert.ok(await mobileNav.getByRole("link",{name,exact:true}).isVisible());
    assert.ok(await mobileNav.getByRole("button",{name:"Logout",exact:true}).isVisible());
    if(process.env.UI_PREVIEW_DIR&&width===390)await page.screenshot({path:process.env.UI_PREVIEW_DIR+"/navbar-mobile.png"});
    await page.keyboard.press("Escape");
    await mobileNav.waitFor({state:"hidden"});
    assert.equal(await toggle.getAttribute("aria-expanded"),"false");
  }
  console.log("PASS mobile/tablet menu opens, exposes all links, and closes on Escape at 320–1023px");
  await page.setViewportSize({width:390,height:850});
  await toggle.click();
  await mobileNav.getByRole("link",{name:"Matches",exact:true}).click();
  await page.waitForURL(base+"/dashboard/matches");
  await mobileNav.waitFor({state:"hidden"});
  await go();
  await toggle.click();
  await page.setViewportSize({width:1280,height:850});
  await desktopNav.waitFor({state:"visible"});
  await page.setViewportSize({width:390,height:850});
  await toggle.waitFor({state:"visible"});
  assert.equal(await toggle.getAttribute("aria-expanded"),"false");
  await mobileNav.waitFor({state:"hidden"});
  console.log("PASS mobile route change and desktop resize reset mobile menu");
  await page.setViewportSize({width:1440,height:1000});
  await dashboard.getByRole("heading",{name:"Free membership",exact:true}).waitFor();

  // Assert all five cards share a top and bottom, and labels/values are bold.
  const metrics = await dashboard.locator(".ndm-stat").evaluateAll(nodes=>nodes.map(n=>{
    const r=n.getBoundingClientRect(),v=n.querySelector(".ndm-stat-value"),label=n.querySelector(".ndm-stat-heading p");
    return {top:r.top,bottom:r.bottom,valueTop:v.getBoundingClientRect().top,labelWeight:+getComputedStyle(label).fontWeight,valueWeight:+getComputedStyle(v).fontWeight};
  }));
  assert.ok(metrics.every(m=>Math.abs(m.top-metrics[0].top)<1&&Math.abs(m.bottom-metrics[0].bottom)<1&&Math.abs(m.valueTop-metrics[0].valueTop)<1&&m.labelWeight>=700&&m.valueWeight>=700));
  console.log("PASS desktop statistics are aligned and bold");
  if(process.env.UI_PREVIEW_DIR)await page.screenshot({path:process.env.UI_PREVIEW_DIR+"/dashboard-desktop.png",fullPage:true});
  await dashboard.getByRole("button",{name:"View my profile",exact:true}).click();
  await page.getByRole("dialog",{name:"My biodata"}).waitFor();
  await page.getByRole("dialog").getByText("Example Member",{exact:true}).first().waitFor();
  await page.getByRole("dialog").getByRole("button",{name:"Close",exact:true}).click();
  assert.equal(await page.getByRole("dialog").count(),0);
  console.log("PASS View my profile still opens and closes the existing API-backed modal");
  assert.equal(await dashboard.getByRole("button",{name:/contact sharing/i}).count(),0);
  assert.ok(await dashboard.getByRole("link",{name:"View membership plans"}).isVisible());
  console.log("PASS no member contact-sharing control; membership plans remains available");
  for (const [name,path] of [["Edit profile","/dashboard/edit-biodata"],["My matches","/dashboard/matches"],["Browse profiles","/dashboard/browse-profiles"],["View interests","/dashboard/interests"],["View membership plans","/membership-plans"]]){
    const link=dashboard.getByRole("link",{name:new RegExp("^"+name,"i")});
    assert.equal(await link.getAttribute("href"),path);
    await link.click();await page.waitForURL(base+path);
    await go();await dashboard.getByRole("heading",{name:"Free membership",exact:true}).waitFor();
  }
  console.log("PASS all five existing dashboard navigation links");
  paid=true;
  await go();
  await dashboard.getByRole("heading",{name:"Anubandha Premium Membership",exact:true}).waitFor();
  await dashboard.locator(".ndm-dashboard-history").last().getByText("₹1,999",{exact:true}).waitFor();
  assert.deepEqual(await stats(),["Anubandha Premium Membership","8","92","4","3"]);
  assert.equal(await dashboard.getByRole("button",{name:/contact sharing/i}).count(),0);
  assert.equal(await dashboard.locator(".ndm-dashboard-credits .ndm-progress span").evaluate(e=>e.style.width),"8%");
  assert.ok(await dashboard.getByText("12 months",{exact:true}).isVisible());
  assert.ok(await dashboard.getByText("Expires 30 Dec 2027",{exact:true}).isVisible());
  console.log("PASS paid membership uses API counts, expiry, usage and payment history");
  await dashboard.getByRole("button",{name:"Next",exact:true}).click();
  await dashboard.locator("a[href='/payments/receipt/"+order2+"']").waitFor();
  await dashboard.getByRole("button",{name:"Previous",exact:true}).click();
  await dashboard.locator("a[href='/payments/receipt/"+orderId+"']").waitFor();
  console.log("PASS payment cursor pagination unchanged");
  for(const width of [1024,768,390,320]){
    await page.setViewportSize({width,height:900});
    await page.waitForTimeout(100);
    const bounds=await dashboard.evaluate(el=>{
      const outer=el.getBoundingClientRect();
      return {width:outer.width,scroll:el.scrollWidth,client:el.clientWidth,overflow:[...el.querySelectorAll(".ndm-stat,.ndm-dashboard-main > section,.ndm-dashboard-history")].some(n=>{const r=n.getBoundingClientRect();return r.left<outer.left-1||r.right>outer.right+1;})};
    });
    assert.ok(!bounds.overflow&&bounds.scroll<=bounds.client+1,"dashboard overflow at "+width+": "+JSON.stringify(bounds));
    const actions=await dashboard.locator(".ndm-dashboard-profile-actions > *").evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom};}));
    assert.ok(Math.abs(actions[0].top-actions[1].top)<1&&Math.abs(actions[0].bottom-actions[1].bottom)<1,"profile action alignment at "+width);
  }
  console.log("PASS no dashboard horizontal overflow at 1024, 768, 390 and 320px with a long paid plan name");
  if(process.env.UI_PREVIEW_DIR){await page.setViewportSize({width:390,height:900});await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(120);await page.screenshot({path:process.env.UI_PREVIEW_DIR+"/dashboard-mobile.png",fullPage:true});}
  await page.setViewportSize({width:1440,height:1000});
  await dashboard.getByRole("link",{name:"View details",exact:true}).click();
  await page.waitForURL(base+"/payments/receipt/"+orderId);
  await page.getByRole("heading",{name:"Payment details",exact:true}).waitFor();
  await go();
  await dashboard.getByRole("button",{name:"I'm married — request closure"}).waitFor();
  page.once("dialog",dialog=>dialog.accept());
  await dashboard.getByRole("button",{name:"I'm married — request closure"}).click();
  await dashboard.getByRole("status").getByText("Closure request submitted.").waitFor();
  assert.deepEqual(mutations.at(-1),["POST","/members/membership/lifecycle/closure-requests",{reason:"MARRIED",confirmClosure:true}]);
  await dashboard.getByText(/Closure request ·/).waitFor();
  console.log("PASS receipt navigation and existing closure request confirmation/API");
  failMembership=true;
  await go(); await dashboard.getByRole("button",{name:"Retry",exact:true}).waitFor();
  assert.deepEqual((await stats()).slice(0,3),["—","—","—"]);
  failMembership=false;
  await dashboard.getByRole("button",{name:"Retry",exact:true}).click();
  await dashboard.getByRole("heading",{name:"Anubandha Premium Membership",exact:true}).waitFor();
  console.log("PASS failed membership request retains retry and does not display false zeroes");
  await page.getByRole("navigation",{name:"Member navigation",exact:true}).getByRole("button",{name:"Logout",exact:true}).click();
  await page.waitForURL(base+"/login");
  assert.ok(calls.some(([m,p])=>m==="POST"&&p==="/auth/logout"));
  console.log("PASS existing logout API and login redirect");
  assert.deepEqual(errors,[]);
  assert.ok(!calls.some(([,p])=>p.includes("/contact-sharing")));
  assert.ok(calls.some(([m,p])=>m==="GET"&&p.includes("/members/interests/received?page=1&pageSize=1&status=PENDING")));
  console.log("ALL DASHBOARD BROWSER CHECKS PASSED");
} finally {
  await browser.close();
}
