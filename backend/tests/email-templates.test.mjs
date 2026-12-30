import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EVENT_CODES,DEFAULT_TEMPLATES,validateTemplate,loadTemplate,sampleTemplate,renderEmail,actionUrl,escapeHtml,trustedOrigin } from "../src/modules/notifications/emailTemplates.js";
import { previewData } from "../src/modules/notifications/emailPreviewData.js";
import { createRecoveryService,newResetToken,resetDigest,parseRequest,parseConfirmation } from "../src/modules/auth/passwordRecovery.service.js";
import { claimImmediate,claimDigest,finishClaim } from "../src/modules/notifications/notificationQueue.js";
import { dispatchClaim } from "../src/modules/notifications/notificationDispatch.js";
import { loadNotificationData } from "../src/modules/notifications/notificationData.js";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const sql=read("../database/migrations/devanga/013_email_templates_and_account_recovery.sql");
const opts={origin:"https://devanga.example.test",production:true,brand:"Namma Devanga Matrimony"};
const env={NODE_ENV:"development",EMAIL_MODE:"console",EMAIL_FROM_NAME:"Namma Devanga Matrimony",FRONTEND_URL:"http://localhost:5173",EMAIL_PASSWORD_RESET_TTL_MINUTES:15,EMAIL_NOTIFICATION_EVENTS:EVENT_CODES.filter(x=>!["EMAIL_OTP","PASSWORD_RESET"].includes(x)).join(",")};
const render=(event,extra={})=>renderEmail(sampleTemplate(event),{...previewData[event],...extra},opts);
const quiet={info(){},error(){}};
for(const code of EVENT_CODES)test("render HTML and plain text for "+code,()=>{
 const msg=render(code);
 assert.ok(msg.subject&&msg.text&&msg.html.startsWith("<!doctype html>"));
 assert.match(msg.html,/Namma Devanga Matrimony/);
 assert.doesNotMatch(msg.html,/\{\{name\}\}|<script|<iframe|<img/i);
 if(code==="EMAIL_OTP"){assert.match(msg.text,/482619/);assert.doesNotMatch(msg.html,/href=/);}
 else {assert.match(msg.html,/href="https:\/\/devanga\.example\.test\//);assert.match(msg.text,/https:\/\/devanga\.example\.test\//);}
});
test("12 seeds and matching migration event codes",()=>{
 assert.equal(DEFAULT_TEMPLATES.length,12);assert.equal(new Set(EVENT_CODES).size,12);
 for(const t of DEFAULT_TEMPLATES)assert.ok(sql.includes("('"+t.event_code+"',"),t.event_code);
});
test("profile approval and rejection include durable IDs and actual reason",()=>{
 assert.match(render("PROFILE_APPROVED").text,/NDM000125/);
 assert.match(render("PROFILE_REJECTED").text,/clearer profile photo/);
});
test("combined interests count reflects supplied persisted count",()=>{assert.match(render("INTEREST_RECEIVED",{count:20}).text,/New received interests: 20/);assert.throws(()=>render("INTEREST_RECEIVED",{count:0}));});
test("payment success contains amount, order, transaction, method, credit count",()=>{
 const t=render("PAYMENT_SUCCESS").text;
 for(const s of ["₹1,499.00","DEMO-987654321","UPI","Contact credits: 100","Confirmed / activated"])assert.ok(t.includes(s),s);
 assert.doesNotMatch(t,/CVV|card number|password/i);
});
test("refund and unpaid messages use distinct actual facts",()=>{
 assert.match(render("REFUND_SUCCESS").text,/Refund amount: ₹1,499.00/);
 assert.match(render("PAYMENT_FAILED").text,/Expired \/ unsuccessful/);
});
test("db copy reloads for every render; parameterized event key; no cache",async()=>{
 let n=0;const db={query:async(s,a)=>{assert.match(s,/WHERE event_code=\$1/);assert.deepEqual(a,["PROFILE_APPROVED"]);return {rows:[{...sampleTemplate("PROFILE_APPROVED"),heading:"Revision "+(++n),version:n}]};}};
 assert.match(renderEmail(await loadTemplate(db,"PROFILE_APPROVED"),previewData.PROFILE_APPROVED,opts).html,/Revision 1/);
 assert.match(renderEmail(await loadTemplate(db,"PROFILE_APPROVED"),previewData.PROFILE_APPROVED,opts).html,/Revision 2/);
 await assert.rejects(loadTemplate({query:async()=>({rows:[]})},"PROFILE_APPROVED"));
});
test("DB template edits reject raw HTML, URLs, control characters, unsafe placeholders",()=>{
 const seed=sampleTemplate("PROFILE_APPROVED");
 for(const body of ["<script>alert(1)</script>","https://evil.test","Contact www.evil.test","{{token}}","Hello {{unknown}}","\0bad"])assert.throws(()=>validateTemplate({...seed,body}));
 assert.throws(()=>validateTemplate({...seed,subject:"Hi\r\nBcc: bad"}));
 assert.throws(()=>validateTemplate({...sampleTemplate("EMAIL_OTP"),action_label:"Click"}));
});
test("dynamic content is HTML escaped and subject protected from newline injection",()=>{
 const data={name:'<img src=x onerror="alert(1)">\r\nBcc: x',reason:"<script>evil()</script>",matrimonyId:"NDM000125"};
 const msg=render("PROFILE_REJECTED",data);assert.doesNotMatch(msg.html,/<script|<img/);assert.match(msg.html,/&lt;script&gt;/);
 assert.equal(escapeHtml("&<\"'"),"&amp;&lt;&quot;&#39;");
 const t={...sampleTemplate("PROFILE_APPROVED"),subject:"Hello {{name}}"};
 assert.doesNotMatch(renderEmail(t,data,opts).subject,/[\r\n]/);
});
test("links come only from trusted origin, no external/custom redirects",()=>{
 assert.equal(actionUrl("PROFILE_APPROVED",{},opts.origin,true),opts.origin+"/login");
 assert.equal(actionUrl("PROFILE_APPROVED",{},"http://localhost:5173"),"http://localhost:5173/login");
 for(const origin of ["http://insecure.test","https://evil.test/path","https://user:pass@evil.test","javascript:alert(1)"])assert.throws(()=>trustedOrigin(origin,true));
 assert.throws(()=>actionUrl("PAYMENT_SUCCESS",{orderId:"//evil.test"},opts.origin,true));
});
test("reset token is a high entropy fragment not query string",()=>{
 const token=newResetToken();assert.match(token,/^[A-Za-z0-9_-]{43}$/);
 assert.notEqual(token,newResetToken());assert.match(resetDigest(token),/^[a-f0-9]{64}$/);
 const url=new URL(actionUrl("PASSWORD_RESET",{token},opts.origin,true));
 assert.equal(url.search,"");assert.equal(url.hash,"#token="+token);
});
test("reset input has exact fields and registration-compatible password policy",()=>{
 assert.equal(parseRequest({email:" MEMBER@example.test "}),"member@example.test");
 assert.throws(()=>parseRequest({email:"bad"}));assert.throws(()=>parseRequest({email:"a@b.test",role:"ADMIN"}));
 const good={token:newResetToken(),password:"abc!1234",confirmPassword:"abc!1234"};
 assert.deepEqual(parseConfirmation(good),{token:good.token,password:good.password});
 for(const value of [{...good,token:"bad"},{...good,password:"short",confirmPassword:"short"},{...good,confirmPassword:"different"},{...good,role:"ADMIN"}])assert.throws(()=>parseConfirmation(value));
});
function recoveryFixture({allow=true,valid=true,changed=true}={}){
 const calls=[];let hashes=0;
 const service=createRecoveryService({pool:{query:async(s,a)=>{calls.push([s,a]);return {rows:[{valid,changed}]};}},environment:"development",rateSecret:"a".repeat(64),limitCounter:async()=>allow,derive:async()=>{hashes++;return "server-hash";},wait:async()=>{},now:()=>0});
 return {service,calls,hashes:()=>hashes};
}
test("reset requests return no existence indicator; queue only, no provider call",async()=>{
 const f=recoveryFixture();assert.equal(await f.service.request({email:"person@example.test"},"127.0.0.1"),undefined);
 assert.match(f.calls[0][0],/queue_member_password_reset\(\$1,\$2,\$3\)/);assert.equal(f.calls[0][1][0],"person@example.test");
 assert.match(f.calls[0][1][2],/^[a-f0-9-]{36}$/);
});
test("request IP throttling happens before queue",async()=>{
 const f=recoveryFixture({allow:false});await assert.rejects(f.service.request({email:"person@example.test"},"ip"),{code:"RESET_RATE_LIMITED"});assert.equal(f.calls.length,0);
});
test("reset confirms only digest and derived hash; no raw password or token sent to DB",async()=>{
 const f=recoveryFixture();const token=newResetToken();await f.service.confirm({token,password:"abc!1234",confirmPassword:"abc!1234"},"ip");
 assert.equal(f.hashes(),1);assert.deepEqual(f.calls[1][1],[resetDigest(token),"development","server-hash"]);
 assert(!JSON.stringify(f.calls).includes(token));assert(!JSON.stringify(f.calls).includes("abc!1234"));
});
test("invalid/expired reset token avoids expensive password hash",async()=>{
 const f=recoveryFixture({valid:false});await assert.rejects(f.service.confirm({token:newResetToken(),password:"abc!1234",confirmPassword:"abc!1234"},"ip"),{code:"INVALID_RESET_TOKEN"});assert.equal(f.hashes(),0);
});
test("concurrent token consumption failure is not reported as success",async()=>{
 const f=recoveryFixture({changed:false});await assert.rejects(f.service.confirm({token:newResetToken(),password:"abc!1234",confirmPassword:"abc!1234"},"ip"),{code:"INVALID_RESET_TOKEN"});
});
test("current production payment context uses verified environment and exact order/recipient",async()=>{
 const row={event_type:"PAYMENT_SUCCESS",event_id:previewData.PAYMENT_SUCCESS.orderId,recipient:"member@example.test"};
 const db={query:async(s,a)=>{assert.match(s,/t.captured/);assert.match(s,/o.status='PAID'/);assert.deepEqual(a,[row.event_id,row.recipient,"production","live"]);return {rows:[previewData.PAYMENT_SUCCESS]};}};
 assert.equal(await loadNotificationData(db,row,{...env,NODE_ENV:"production"}),previewData.PAYMENT_SUCCESS);
});
test("refund requires verified success and refunded order",async()=>{
 const row={event_type:"REFUND_SUCCESS",event_id:previewData.REFUND_SUCCESS.orderId,recipient:"member@example.test"};
 assert.equal(await loadNotificationData({query:async(s)=>{assert.match(s,/o.status='REFUNDED'/);assert.match(s,/r.status='SUCCESS'/);return {rows:[]};}},row,env),null);
});
test("stale member notice skips before reading profile detail",async()=>{
 let n=0;const result=await loadNotificationData({query:async(s)=>{n++;assert.match(s,/membership_notice_eligible/);return {rows:[{eligible:false}]};}},{event_type:"PLAN_EXPIRING_7D",event_id:"membership:12",recipient:"member@example.test"},env);
 assert.equal(result,null);assert.equal(n,1);
});
test("invalid legacy event IDs are never guessed or looked up",async()=>{
 const db={query:async()=>assert.fail("unexpected query")};
 for(const e of ["PROFILE_APPROVED","PAYMENT_SUCCESS","PLAN_EXPIRED","PASSWORD_RESET","INTEREST_ACCEPTED"])assert.equal(await loadNotificationData(db,{event_type:e,event_id:"invalid",recipient:"member@example.test"},env),null);
});
test("password reset issuance sends only hash to DB and keeps token in memory",async()=>{
 const token=newResetToken();let n=0;
 const db={query:async(s,args)=>{n++;if(n===1){assert.match(s,/issue_member_password_reset/);assert.equal(args[3],resetDigest(token));assert.equal(args[4],15);return {rows:[{issued:true}]};}return {rows:[{name:"Demo"}]};}};
 const data=await loadNotificationData(db,{event_type:"PASSWORD_RESET",event_id:"password-reset:11111111-1111-4111-8111-111111111111",recipient:"member@example.test"},env,{tokenFactory:()=>token});assert.equal(data.token,token);
});
function queueFixture(handler){
 const calls=[];const client={query:async(s,a)=>{calls.push([s,a]);return handler(s,a);},release(){}};
 return {pool:{...client,connect:async()=>client},calls};
}
test("immediate claim preserves SKIP LOCKED and keeps received interests out",async()=>{
 const db={query:async(s)=>{assert.match(s,/FOR UPDATE SKIP LOCKED/);assert.match(s,/event_type<>'INTEREST_RECEIVED'/);return {rows:[{notification_id:1}]};}};
 assert.equal((await claimImmediate(db)).notification_id,1);
});
test("digest claims mature events together after reserving unique recipient/day",async()=>{
 const f=queueFixture(s=>s.includes("CROSS JOIN clock")?{rows:[{recipient:"member@example.test",today:"2026-12-30"}]}:s.includes("INSERT INTO")?{rowCount:1}:s.includes("UPDATE")?{rowCount:8}:{rows:[]});
 const row=await claimDigest(f.pool,9,{idFactory:()=>"unit-id"});assert.equal(row.digest_id,"unit-id");
 assert.match(f.calls[1][0],/q.interest_day<c.today/);assert.match(f.calls[2][0],/ON CONFLICT\(recipient,send_day\) DO NOTHING/);
 assert.match(f.calls[3][0],/interest_day<\$3::date/);assert.equal(f.calls.at(-1)[0],"COMMIT");
});
test("concurrent digest reservation conflict never claims rows",async()=>{
 const f=queueFixture(s=>s.includes("CROSS JOIN")?{rows:[{recipient:"x@example.test",today:"2026-12-30"}]}:s.includes("INSERT INTO")?{rowCount:0}:{rows:[]});
 assert.equal(await claimDigest(f.pool,9),null);assert(!f.calls.some(([s])=>s.includes("UPDATE ")));
});
test("quota deferral releases digest slot in same transaction",async()=>{
 const f=queueFixture(()=>({rowCount:1}));await finishClaim(f.pool,{digest_id:"unit-id"},"DEFER");
 assert.match(f.calls[1][0],/digest_id=NULL/);assert.match(f.calls[2][0],/DELETE FROM/);assert.equal(f.calls.at(-1)[0],"COMMIT");
});
test("ambiguous digest outcome never releases reservation or retries",async()=>{
 const f=queueFixture(()=>({rowCount:1}));await finishClaim(f.pool,{digest_id:"unit-id"},"FAILED");
 assert(!f.calls.some(([s])=>s.includes("DELETE FROM")));assert.deepEqual(f.calls[1][1],["unit-id","FAILED"]);
});
const dispatchFixture=(event,extra={})=>{
 let sent=[],final=[];
 const row={event_type:event,event_id:"fixture",recipient:"member@example.test",notification_id:1};
 const deps={pool:{},row,env,sendEmail:async v=>{sent.push(v);return {mode:"DEV"};},
 load:async()=>previewData[event],template:async(_,e)=>sampleTemplate(e),finish:async(_,r,outcome)=>final.push(outcome),log:quiet,...extra};
 return {deps,sent,final};
};
test("dispatch uses DB template and sends HTML/plain text once",async()=>{
 const f=dispatchFixture("PROFILE_APPROVED");assert.equal(await dispatchClaim(f.deps),"SIMULATED");assert.equal(f.sent.length,1);assert.equal(f.sent[0].category,"NOTIFICATION");assert.match(f.sent[0].html,/NDM000125/);
});
test("disabled event is skipped without provider or template lookup",async()=>{
 const f=dispatchFixture("PROFILE_APPROVED",{env:{...env,EMAIL_NOTIFICATION_EVENTS:""},load:async()=>assert.fail("should not load")});assert.equal(await dispatchClaim(f.deps),"SKIPPED");assert.equal(f.sent.length,0);
});
test("password reset uses security quota even when notification event allowlist is empty",async()=>{
 const f=dispatchFixture("PASSWORD_RESET",{env:{...env,EMAIL_NOTIFICATION_EVENTS:""}});assert.equal(await dispatchClaim(f.deps),"SIMULATED");assert.equal(f.sent[0].category,"SECURITY");
});
test("stale rows skip sending",async()=>{
 const f=dispatchFixture("PAYMENT_FAILED",{load:async()=>null});assert.equal(await dispatchClaim(f.deps),"SKIPPED");assert.equal(f.sent.length,0);
});
test("quota exhaustion defers, uncertain provider error fails",async()=>{
 for(const [code,outcome] of [["DELIVERY_QUOTA_EXHAUSTED","DEFER"],["NETWORK","FAILED"]]){
  const f=dispatchFixture("PROFILE_APPROVED",{sendEmail:async()=>{throw Object.assign(Error("network"),{code});}});
  assert.equal(await dispatchClaim(f.deps),outcome);assert.deepEqual(f.final,[outcome]);
 }
});
test("production password reset never logs secret, token or URL",async()=>{
 const f=dispatchFixture("PASSWORD_RESET",{env:{...env,NODE_ENV:"production",EMAIL_MODE:"brevo",FRONTEND_URL:opts.origin},sendEmail:async()=>({mode:"SMTP"}),log:{info:()=>assert.fail("unexpected log"),error:()=>assert.fail("unexpected error")}});
 assert.equal(await dispatchClaim(f.deps),"SENT");
});
test("migration guards template privileges, membership reset and verified refund trigger",()=>{
 for(const s of ["GRANT SELECT ON namma_devanga_matrimony.email_templates","UNIQUE(recipient,send_day)","OLD.status IS DISTINCT FROM NEW.status","r.status='SUCCESS'","status='SENDING'","u.role='MEMBER'","r.token_expires_at>clock_timestamp()","SET revoked_at=clock_timestamp()","SET used_at=clock_timestamp()","FOR UPDATE","SECURITY DEFINER SET search_path=pg_catalog"])assert.ok(sql.includes(s),s);
 assert.doesNotMatch(sql,/GRANT UPDATE.*password_hash|GRANT SELECT ON namma_devanga_matrimony.member_password_reset_requests|DROP TABLE|TRUNCATE/i);
});
test("preview script has no SMTP/payment provider imports and guards production DB preview",()=>{
 const code=read("../scripts/preview-email-templates.mjs");
 assert.doesNotMatch(code,/sendMail|sendEmail|cashfree\.provider|sms\.service/);
 assert.match(code,/env.NODE_ENV==="production"/);assert.match(code,/previewData/);
});
