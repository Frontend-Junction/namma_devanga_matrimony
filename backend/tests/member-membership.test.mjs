import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as repo from "../src/modules/membership/membership.repository.js";
import {createMembershipService} from "../src/modules/membership/membership.service.js";
import {createMemberService} from "../src/modules/members/member.service.js";
import {setRefreshCookie,clearRefreshCookie} from "../src/modules/auth/auth.cookies.js";

const auth={role:"MEMBER",userId:"11",sessionId:"00000000-0000-4000-8000-000000000001"};
const actor={userId:"11",sessionId:auth.sessionId,environment:"development"};
const viewer={profile_id:"42",matrimony_id:"NDM00000042"},target="NDM00000057";
const paid={plan_id:"2",plan_code:"SIX_MONTHS",display_name:"Bandhana Plus",kind:"PAID",price_paise:"149900",currency:"INR",
 validity_type:"MONTHS",duration_months:6,contact_limit:100,relationship_manager:false,
 description:{intro:"A meaningful journey",highlights:["Community"]},subscription_id:"90",
 starts_at:"2026-12-30T12:00:00Z",ends_at:"2027-06-30T12:00:00Z"};
const free={...paid,plan_id:"1",plan_code:"FREE",display_name:"Free membership",kind:"FREE",price_paise:"0",
 validity_type:"FREE",duration_months:null,contact_limit:0,subscription_id:null,starts_at:null,ends_at:null};
const till={...paid,plan_code:"UNTIL_MARRIED",display_name:"Jeevana Sangathi",price_paise:"299900",validity_type:"UNTIL_MARRIED",duration_months:null,
 contact_limit:350,relationship_manager:true,ends_at:null};
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const sql=read("../database/migrations/devanga/010_membership_plans_and_entitlements.sql");
const fn=sql.slice(sql.indexOf("CREATE FUNCTION namma_devanga_matrimony.unlock_member_contact("),sql.indexOf("-- Restore exactly"));
const fail=code=>e=>e.code===code;
function fakePool(){
 const statements=[],client={query:async q=>{statements.push(q);return {rows:[]};},release:()=>{}};
 return {pool:{connect:async()=>client},statements,client};
}
test("plan prices are integer paise; paid plan quota is per term",()=>{
 const p=repo.planSummary(paid);
 assert.equal(p.pricePaise,149900);assert.equal(p.contactLimit,100);assert.equal(p.validityLabel,"6 months");
 assert.equal(p.unlimitedProfileVisits,true);assert.equal(p.unlimitedInterests,true);
 assert.equal(p.dailyProfileViewLimit,undefined);assert.equal(p.dailyInterestLimit,undefined);
});
test("until marriage costs INR 2999 and has no fixed expiry duration",()=>{
 const p=repo.planSummary(till);
 assert.equal(p.pricePaise,299900);assert.equal(p.priceInr,2999);assert.equal(p.durationMonths,null);assert.equal(p.contactLimit,350);
 assert.equal(p.validityLabel,"Till you marry");assert.equal(p.relationshipManager,true);
});
test("one-year label and manager benefit derive from actual fields",()=>{
 const p=repo.planSummary({...paid,duration_months:12,contact_limit:200,relationship_manager:true});
 assert.equal(p.validityLabel,"1 year");assert.ok(p.benefits.includes("Dedicated relationship manager"));
 assert.match(p.benefits[0],/200/);
});
test("description JSON strings cannot inject markup in generated HTML",()=>{
 const p=repo.planSummary({...paid,description:{intro:'<img src=x onerror="alert(1)"> &',highlights:["<script>x</script>","'"]}});
 assert.match(p.descriptionHtml,/&lt;img/);assert.match(p.descriptionHtml,/&quot;/);
 assert.match(p.descriptionHtml,/&amp;/);assert.match(p.descriptionHtml,/&lt;script&gt;/);
 assert.doesNotMatch(p.descriptionHtml,/<img|<script/);
});
test("malformed JSON description fails safe and ignores arbitrary HTML properties",()=>{
 const p=repo.planSummary({...paid,description:{intro:7,highlights:[null,5,"hello"],html:"<script>"}});
 assert.deepEqual(p.description,{intro:"",highlights:["hello"]});assert.doesNotMatch(p.descriptionHtml,/script/);
});
test("catalog is paid published only, stable ordering, no checkout",async()=>{
 const data=await repo.listPlans({query:async q=>{
  assert.match(q,/WHERE kind='PAID' AND is_published/);assert.match(q,/ORDER BY sort_order,plan_id/);
  assert.match(q,/FROM namma_devanga_matrimony.membership_plan_prices/);assert.doesNotMatch(q,/comparison|discount|offer_valid_until/);
  return {rows:[paid,till]};
 }});
 assert.equal(data.purchaseAvailable,false);assert.ok(data.plans.every(p=>p.purchaseAvailable===false));
 assert.equal(data.plans[1].priceConfigured,true);assert.equal(data.plans[1].priceInr,2999);assert.equal(data.plans[1].comparison,undefined);
});
test("catalog ignores external comparison and discount fields even if a mocked row includes them",async()=>{
 const data=await repo.listPlans({query:async()=>({rows:[{...paid,comparison_data:{pricePaise:440000},discount:99,regular_price_paise:200000}]})});
 const plan=data.plans[0];assert.equal(plan.comparison,undefined);assert.equal(plan.discount,undefined);
 assert.equal(plan.pricing,undefined);assert.equal(plan.priceInr,1499);
});
test("usage uses one subscription and no daily reset",async()=>{
 const db={query:async(q,a)=>{
  assert.deepEqual(a,["42"]);assert.match(q,/c.subscription_id=m.subscription_id/);
  assert.doesNotMatch(q,/member_profile_daily_views|view_date|member_interests/);
  return {rows:[{...paid,contacts_used:"26",contact_sharing_enabled:true}]};
 }};
 const data=await repo.currentMembership(db,viewer);
 assert.deepEqual(data.usage.contacts,{limit:100,used:26,remaining:74});assert.equal(data.contactSharingEnabled,true);
});
test("free membership has no contact unlocks but unlimited visits/interests",async()=>{
 const data=await repo.currentMembership({query:async()=>({rows:[{...free,contacts_used:"0"}]})},viewer);
 assert.equal(data.status,"FREE");assert.deepEqual(data.usage.contacts,{limit:0,used:0,remaining:0});
 assert.equal(data.plan.unlimitedProfileVisits,true);assert.equal(data.plan.unlimitedInterests,true);
});
test("remaining does not go negative",()=>assert.deepEqual(repo.contactUsage(50,51),{limit:50,used:51,remaining:0}));
test("missing effective plan returns null",async()=>assert.equal(await repo.currentMembership({query:async()=>({rows:[]})},viewer),null));
test("membership history scopes by viewer, purchased snapshots and nullable expiry",async()=>{
 const calls=[],db={query:async(q,a)=>{calls.push({q,a});return {rows:calls.length===1?[{total:"1"}]:[{...paid,contacts_used:"50",effective_status:"EXPIRED"}]};}};
 const result=await repo.subscriptionHistory(db,viewer,{page:2,pageSize:10});
 assert.deepEqual(calls.map(c=>c.a),[["42"],["42",10,10]]);
 assert.match(calls[1].q,/s.ends_at IS NOT NULL/);assert.match(calls[1].q,/contact_limit_snapshot/);
 assert.equal(result.subscriptions[0].usage.contacts.remaining,50);
});
test("unlock sends only trusted actor and target; returns contact plus current usage",async()=>{
 const db={query:async(q,a)=>{assert.match(q,/unlock_member_contact/);assert.deepEqual(a,["11",auth.sessionId,"development",target]);
 return {rows:[{subscription_id:"90",phone:"+919000000000",email:"fictional@example.test",contact_limit:100,contacts_used:"27",newly_unlocked:true}]};}};
 const data=await repo.unlockContact(db,actor,target);
 assert.deepEqual(data.usage.contacts,{limit:100,used:27,remaining:73});assert.equal(data.newlyUnlocked,true);
 assert.equal(data.contacts.email,"fictional@example.test");
});
test("repeat unlock response does not increment usage",async()=>{
 const data=await repo.unlockContact({query:async()=>({rows:[{subscription_id:"90",contact_limit:50,contacts_used:"50",newly_unlocked:false}]})},actor,target);
 assert.equal(data.newlyUnlocked,false);assert.equal(data.usage.contacts.remaining,0);assert.equal(data.usage.contacts.used,50);
});
test("contact sharing uses only authenticated identity",async()=>{
 const data=await repo.setContactSharing({query:async(q,a)=>{assert.match(q,/set_member_contact_sharing/);assert.deepEqual(a,["11",auth.sessionId,"development",false]);return {rows:[{enabled:false}]};}},actor,false);
 assert.deepEqual(data,{contactSharingEnabled:false});
});
test("membership reads require current member session and read-only snapshot",async()=>{
 const f=fakePool(),svc=createMembershipService({pool:f.pool,environment:"development",repo:{
  getViewer:async(db,a)=>{assert.deepEqual(a,actor);return viewer;},listPlans:async()=>({plans:[]}),
  currentMembership:async(db,v)=>{assert.equal(v,viewer);return {status:"FREE"};}
 }});
 assert.deepEqual(await svc.plans(auth),{plans:[]});assert.deepEqual(await svc.current(auth),{status:"FREE"});
 assert.ok(f.statements.includes("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY"));
 assert.equal(f.statements.at(-1),"COMMIT");
});
test("admin and anonymous access fail before database",async()=>{
 const f=fakePool(),svc=createMembershipService({pool:f.pool,environment:"development"});
 await assert.rejects(svc.unlock({...auth,role:"ADMIN"},target),fail("FORBIDDEN"));
 await assert.rejects(svc.current(null),fail("FORBIDDEN"));assert.equal(f.statements.length,0);
});
test("revoked session and missing configuration fail safely",async()=>{
 const f=fakePool(),svc=createMembershipService({pool:f.pool,environment:"development",repo:{getViewer:async()=>null}});
 await assert.rejects(svc.current(auth),fail("INVALID_SESSION"));assert.equal(f.statements.at(-1),"ROLLBACK");
 const g=fakePool(),s=createMembershipService({pool:g.pool,environment:"development",repo:{getViewer:async()=>viewer,currentMembership:async()=>null}});
 await assert.rejects(s.current(auth),fail("MEMBERSHIP_UNAVAILABLE"));
});
test("private unlock commits before response, without repeatable-read snapshot",async()=>{
 const f=fakePool(),svc=createMembershipService({pool:f.pool,environment:"development",repo:{unlockContact:async(db,a,id)=>{
  assert.equal(db,f.client);assert.deepEqual(a,actor);assert.equal(id,target);return {newlyUnlocked:true};
 }}});
 assert.deepEqual(await svc.unlock(auth,target),{newlyUnlocked:true});assert.deepEqual(f.statements,["BEGIN","COMMIT"]);
});
for(const [dbCode,apiCode] of [["NM004","PAID_MEMBERSHIP_REQUIRED"],["NM005","CONTACT_LIMIT_REACHED"],["NM006","CONTACT_UNAVAILABLE"],["NS001","INVALID_SESSION"],["40P01","RETRY_OPERATION"]]){
 test("unlock "+dbCode+" rolls back and maps "+apiCode,async()=>{
  const f=fakePool(),svc=createMembershipService({pool:f.pool,environment:"development",repo:{unlockContact:async()=>{throw Object.assign(Error("private DB data"),{code:dbCode});}}});
  await assert.rejects(svc.unlock(auth,target),e=>e.code===apiCode&&!e.message.includes("private"));
  assert.equal(f.statements.at(-1),"ROLLBACK");
 });
}
test("full profile and photos no longer call a membership accounting guard",async()=>{
 const f=fakePool(),svc=createMemberService({pool:f.pool,environment:"development",repo:{getViewer:async()=>viewer,
   browseDetail:async()=>({matrimonyId:target}),browsePhoto:async()=>({mime_type:"image/jpeg"})}});
 assert.deepEqual(await svc.detail(auth,target),{matrimonyId:target});assert.equal((await svc.photo(auth,target,"1")).mime_type,"image/jpeg");
 assert.doesNotMatch(f.statements.join(" "),/unlock_member_contact|authorize_member_profile_view/);
});
test("migration seeds exactly requested paid amounts, validity and contacts",()=>{
 assert.match(sql,/'PAID',89900,'MONTHS',3,50,false/);assert.match(sql,/'PAID',149900,'MONTHS',6,100,false/);
 assert.match(sql,/'PAID',199900,'MONTHS',12,200,true/);assert.match(sql,/'PAID',299900,'UNTIL_MARRIED',NULL,350,true/);
 assert.doesNotMatch(sql,/CREATE TABLE namma_devanga_matrimony.member_profile_daily_views/);
});
test("migration preserves old catalog and views, refuses nonempty subscriptions",()=>{
 assert.match(sql,/Earlier subscription rows exist/);assert.match(sql,/RENAME TO legacy_membership_plans_010/);
 assert.match(sql,/RENAME TO legacy_member_profile_daily_views_010/);
 assert.match(sql,/DROP FUNCTION IF EXISTS namma_devanga_matrimony.authorize_member_profile_view/);
});
test("unlock SQL checks member, active term, target consent, quota and duplicate under locks",()=>{
 assert.match(fn,/lock_social_actor/);assert.match(fn,/FOR UPDATE/);assert.match(fn,/p.contact_sharing_enabled/);
 assert.match(fn,/u.email_verified_at IS NOT NULL AND u.mobile_verified_at IS NOT NULL/);
 assert.match(fn,/FOR SHARE OF p,u/);assert.match(fn,/s.ends_at IS NULL OR v_now<s.ends_at/);
 assert.match(fn,/IF NOT EXISTS\(SELECT 1 FROM namma_devanga_matrimony.member_contact_unlocks/);
 assert.ok(fn.indexOf("IF NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_contact_unlocks")<fn.indexOf("IF v_count>=v_limit"));
 assert.match(fn,/INSERT INTO namma_devanga_matrimony.member_contact_unlocks/);
 assert.match(sql,/PRIMARY KEY\(subscription_id,target_profile_id\)/);
 assert.match(sql,/FOREIGN KEY\(subscription_id,viewer_profile_id\)/);
});
test("migration restricts direct writes and has active term fallback with snapshots",()=>{
 assert.match(sql,/REVOKE ALL ON namma_devanga_matrimony.membership_plans,namma_devanga_matrimony.member_subscriptions,/);
 assert.match(sql,/GRANT SELECT ON namma_devanga_matrimony.membership_plans,namma_devanga_matrimony.member_subscriptions,/);
 assert.match(sql,/s.contact_limit_snapshot AS contact_limit/);
 assert.match(sql,/s.ends_at IS NULL OR p_at<s.ends_at/);
 assert.match(sql,/make_interval\(months=>duration_months_snapshot\)/);
});
test("interest send restored to Batch 9 and only minute burst limit remains",()=>{
 const routes=read("../src/modules/social/social.routes.js");
 assert.match(routes,/member-interest-send-burst",20,60/);assert.doesNotMatch(routes,/member-interest-send",20,86400/);
 const send=sql.slice(sql.indexOf("CREATE OR REPLACE FUNCTION namma_devanga_matrimony.send_member_interest"));
 assert.doesNotMatch(send,/check_member_interest_entitlement/);
 assert.match(send,/INSERT INTO namma_devanga_matrimony.member_interests/);
});
test("contact routes use POST, trusted mutation, no-store, and authenticated mounting",()=>{
 const routes=read("../src/modules/membership/membership.routes.js"),member=read("../src/modules/members/member.routes.js");
 assert.match(routes,/router.post\("\/profiles\/:matrimonyId\/contact"/);
 assert.match(routes,/assertTrustedMutation\(req,authConfig\)/);assert.match(routes,/Cache-Control","no-store/);
 assert.ok(member.indexOf("router.use(requireAuth,requireMember)")<member.indexOf("router.use(membershipRoutes)"));
 assert.doesNotMatch(routes,/router\.(post|put|patch)\("\/membership\/(activate|purchase|checkout)/);
});
test("member session cookie persists across reload without persistent expiration; admin unchanged",()=>{
 const config={refreshCookieName:"ndm",environment:"production"},calls=[];
 const res={cookie:(...args)=>calls.push(args),clearCookie:(...args)=>calls.push(args)};
 const future=new Date(Date.now()+100000);
 setRefreshCookie(res,config,"token",future,"MEMBER");setRefreshCookie(res,config,"token",future,"ADMIN");clearRefreshCookie(res,config);
 assert.equal(calls[0][2].maxAge,undefined);assert.equal(calls[0][2].expires,undefined);
 assert.equal(calls[0][2].httpOnly,true);assert.equal(calls[0][2].secure,true);
 assert.ok(calls[1][2].maxAge>0);assert.equal(calls[2][1].path,"/api/v1/auth");
});

test("single fresh migration initializes names, descriptions and final prices",()=>{
  assert.match(sql,/'THREE_MONTHS','Sangama Gold',/);
  assert.match(sql,/'SIX_MONTHS','Bandhana Plus',/);
  assert.match(sql,/'ONE_YEAR','Anubandha Premium',/);
  assert.match(sql,/'UNTIL_MARRIED','Jeevana Sangathi',/);
  assert.match(sql,/'PAID',299900,'UNTIL_MARRIED'/);
  assert.doesNotMatch(sql,/'PAID',300000/);
  assert.doesNotMatch(sql,/(?:UPDATE|DELETE FROM|DROP TABLE) namma_devanga_matrimony\.(?:member_subscriptions|member_contact_unlocks)/i);
});
test("priceInr displays 2999 while pricePaise stays exactly 299900",()=>{
 const p=repo.planSummary(till);assert.equal(p.priceInr,2999);assert.equal(p.pricePaise,299900);
 const p2=repo.planSummary({...paid,price_paise:"12345"});assert.equal(p2.priceInr,123.45);
});
test("unset catalog price remains null instead of becoming free",async()=>{
 const data=await repo.listPlans({query:async()=>({rows:[{...paid,price_paise:null}]})});
 const p=data.plans[0];assert.equal(p.pricePaise,null);assert.equal(p.priceInr,null);
 assert.equal(p.priceConfigured,false);assert.equal(p.purchaseAvailable,false);
});
test("four paid cards return the correct INR amounts and dynamic benefits",async()=>{
 const rows=[[89900,899,50,false],[149900,1499,100,false],[199900,1999,200,true],[299900,2999,350,true]];
 const data=await repo.listPlans({query:async()=>({rows:rows.map(([paise,inr,limit,manager])=>({...paid,price_paise:String(paise),contact_limit:limit,relationship_manager:manager}))})});
 assert.deepEqual(data.plans.map(p=>[p.pricePaise,p.priceInr,p.contactLimit,p.relationshipManager]),rows);
 assert.ok(data.plans.every(p=>p.benefits.includes("Unlimited profile photo views")&&p.benefits.includes("Access to partner matches")));
});
test("fresh schema and catalog contain no regular price, discount, offer expiry or external comparison fields",()=>{
 assert.doesNotMatch(sql,/regular_price_paise|discount_paise|discount_percent|offer_valid_until|show_comparison|comparison_data/);
 const repoCode=read("../src/modules/membership/membership.repository.js");
 assert.doesNotMatch(repoCode,/regular_price_paise|discountPercent|offerValidUntil|comparison_data/);
});
test("rupee display view divides paise by 100 and remains read-only for the app role",()=>{
 assert.match(sql,/round\(p.price_paise::numeric\/100,2\) AS payable_inr/);
 assert.match(sql,/REVOKE ALL ON namma_devanga_matrimony.membership_plan_prices FROM PUBLIC,namma_devanga_app/);
 assert.match(sql,/GRANT SELECT ON namma_devanga_matrimony.membership_plan_prices TO namma_devanga_app/);
});
