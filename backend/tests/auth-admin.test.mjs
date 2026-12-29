import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac,randomUUID } from "node:crypto";
import { signAccessToken,verifyAccessToken } from "../src/utils/accessToken.js";
import { createTotpSecret,base32Encode,totpAtCounter,matchTotp,encryptTotp,decryptTotp } from "../src/utils/adminTotp.js";
import { parseLogin } from "../src/modules/auth/auth.validation.js";
import { createAuthService } from "../src/modules/auth/auth.service.js";
import { parseList,parseReview,parseMatrimonyId } from "../src/modules/admin/admin.validation.js";
import { reviewProfile } from "../src/modules/admin/admin.service.js";
import { readRefreshCookie,assertTrustedMutation,setRefreshCookie,clearRefreshCookie } from "../src/modules/auth/auth.cookies.js";
import { hashPassword,verifyPassword } from "../src/utils/password.js";

const config={environment:"development",jwtSecret:"ab".repeat(32),mfaKey:"cd".repeat(32),rateSecret:"ef".repeat(32),
 accessSeconds:900,memberSessionSeconds:604800,adminSessionSeconds:7200,refreshCookieName:"ndm_refresh",
 frontendUrl:"http://localhost:5173"};
const now=Date.parse("2026-12-29T12:00:00Z");
const subject={userId:"1",sessionId:randomUUID(),expiresAt:new Date(now+3600000)};
const fail=(code)=>e=>e.code===code;
const signed=()=>signAccessToken(config,subject,now).accessToken;

test("HS256 JWT round trip, session expiry capped and no PII claims",()=>{
 const {accessToken,accessTokenExpiresAt}=signAccessToken(config,{...subject,expiresAt:new Date(now+10000)},now);
 assert.equal(accessTokenExpiresAt,new Date(now+10000).toISOString());
 assert.deepEqual(verifyAccessToken(config,accessToken,now),{userId:subject.userId,sessionId:subject.sessionId});
 assert.equal(JSON.parse(Buffer.from(accessToken.split(".")[1],"base64url")).email,undefined);
});
test("JWT rejects altered signature, alg none, wrong audience, expired token, future iat and untrusted claims",()=>{
 const token=signed(),parts=token.split(".");
 assert.throws(()=>verifyAccessToken(config,parts[0]+"."+parts[1]+"."+(parts[2][0]==="A"?"B":"A")+parts[2].slice(1),now),fail("INVALID_ACCESS_TOKEN"));
 assert.throws(()=>verifyAccessToken(config,Buffer.from('{"alg":"none"}').toString("base64url")+"."+parts[1]+".",now),fail("INVALID_ACCESS_TOKEN"));
 assert.throws(()=>verifyAccessToken({...config,environment:"production"},token,now),fail("INVALID_ACCESS_TOKEN"));
 assert.throws(()=>verifyAccessToken({...config,jwtSecret:"01".repeat(32)},token,now),fail("INVALID_ACCESS_TOKEN"));
 assert.throws(()=>verifyAccessToken(config,token,now+900000),fail("INVALID_ACCESS_TOKEN"));
 assert.throws(()=>verifyAccessToken(config,token,now-60000),fail("INVALID_ACCESS_TOKEN"));
 const p=JSON.parse(Buffer.from(parts[1],"base64url"));p.role="ADMIN";
 const body=parts[0]+"."+Buffer.from(JSON.stringify(p)).toString("base64url");
 const bad=body+"."+createHmac("sha256",Buffer.from(config.jwtSecret,"hex")).update(body).digest("base64url");
 assert.throws(()=>verifyAccessToken(config,bad,now),fail("INVALID_ACCESS_TOKEN"));
});
test("TOTP matches RFC test vector, rejects reused and wrong code",()=>{
 const key=Buffer.from("12345678901234567890");
 assert.equal(totpAtCounter(key,1,8),"94287082");
 assert.equal(totpAtCounter(key,1),"287082");
 assert.equal(matchTotp(key,"287082",-1,59000),1);
 assert.equal(matchTotp(key,"287082",1,59000),null);
 assert.equal(matchTotp(key,"000000",-1,59000),null);
 assert.equal(base32Encode(Buffer.from("foo")),"MZXW6");
});
test("TOTP encrypted seed authenticates ciphertext and admin identity",()=>{
 const secret=createTotpSecret(),encrypted=encryptTotp(secret,config.mfaKey,1);
 assert.equal(encrypted.length,48);
 assert.deepEqual(decryptTotp(encrypted,config.mfaKey,1),secret);
 assert.throws(()=>decryptTotp(encrypted,config.mfaKey,2));
 const altered=Buffer.from(encrypted);altered[47]^=1;
 assert.throws(()=>decryptTotp(altered,config.mfaKey,1));
});
test("login inputs reject role escalation and invalid TOTP",()=>{
 assert.equal(parseLogin({email:"TEST@EXAMPLE.TEST",password:"x"},"MEMBER").email,"test@example.test");
 assert.throws(()=>parseLogin({email:"x@example.test",password:"x",role:"ADMIN"},"MEMBER"));
 assert.throws(()=>parseLogin({email:"x@example.test",password:"x",totp:123456},"ADMIN"));
});
test("cookie is HttpOnly, production Secure, restricted path; cross-site mutation denied",()=>{
 const req=headers=>({get:k=>headers[k]});
 assert.doesNotThrow(()=>assertTrustedMutation(req({"X-NDM-Client":"web",Origin:config.frontendUrl}),config));
 assert.throws(()=>assertTrustedMutation(req({"X-NDM-Client":"web",Origin:"https://attacker.test"}),config),fail("UNTRUSTED_ORIGIN"));
 assert.throws(()=>assertTrustedMutation(req({}),config),fail("UNTRUSTED_ORIGIN"));
 const token="a".repeat(43);
 assert.equal(readRefreshCookie(req({Cookie:"ndm_refresh="+token}),config),token);
 assert.equal(readRefreshCookie(req({Cookie:"ndm_refresh="+token+"; ndm_refresh="+token}),config),null);
 const calls=[],res={cookie:(...x)=>calls.push(x),clearCookie:(...x)=>calls.push(x)};
 setRefreshCookie(res,{...config,environment:"production"},token,new Date(Date.now()+10000));
 clearRefreshCookie(res,config);
 assert.equal(calls[0][2].httpOnly,true);assert.equal(calls[0][2].secure,true);assert.equal(calls[0][2].sameSite,"strict");
 assert.equal(calls[0][2].path,"/api/v1/auth");
 assert.equal(calls[1][1].path,"/api/v1/auth");
});

function fixture({status="APPROVED",role="MEMBER",environment="development",dev=true,accountStatus="ACTIVE",allowed=true}={}){
 const row={user_id:"1",email:"test@example.test",role,account_status:accountStatus,password_hash:"mock",
  email_verified_at:new Date(now),mobile_verified_at:new Date(now),
  email_verification_mode:dev?"DEV":"SMTP",mobile_verification_mode:dev?"DEV":"SMS",
  approval_status:status,matrimony_id:"NDM00000001",full_name:"Fictional"};
 const sessions=new Map(),refresh=new Map(),log=[];
 const secret=createTotpSecret();
 const mfa={encrypted_secret:encryptTotp(secret,config.mfaKey,row.user_id),last_counter:-1};
 const client={query:async sql=>{log.push(sql);return {rows:[]};},release(){}};
 const pool={connect:async()=>client};
 const repo={
  findAccount:async(_db,email,r)=>email===row.email&&r===row.role?{...row}:null,
  lockAccount:async()=>({...row}),
  lockAdminMfa:async()=>mfa,
  consumeAdminCounter:async(_db,_id,c)=>{if(c<=mfa.last_counter)return false;mfa.last_counter=c;return true;},
  createSession:async(_db,x)=>{const s={session_id:x.sessionId,user_id:x.userId,role_at_login:x.role,environment:x.environment,
    expires_at:new Date(now+x.ttlSeconds*1000),revoked_at:null,expired:false,mfa_verified_at:x.role==="ADMIN"?new Date(now):null};sessions.set(s.session_id,s);return s;},
  insertRefreshToken:async(_db,id,digest)=>refresh.set(digest,{session_id:id,used_at:null}),
  findRefreshToken:async(_db,h)=>refresh.get(h)??null,
  consumeRefreshToken:async(_db,h)=>{const t=refresh.get(h);if(!t||t.used_at)return false;t.used_at=new Date(now);return true;},
  getSession:async(_db,id)=>sessions.has(id)?{...row,...sessions.get(id),mfa_configured:role==="ADMIN"}:null,
  revokeSession:async(_db,id)=>{sessions.get(id).revoked_at=new Date(now);},
  recordLogin:async()=>{},
 };
 const service=createAuthService({pool,repo,config:{...config,environment},now:()=>now,
  passwordVerifier:async(p,h)=>p==="correct"&&h==="mock",limitCounter:async()=>allowed});
 const login=(overrides={})=>service.login({email:row.email,password:"correct",role,ip:"local",...overrides});
 return {service,login,row,sessions,refresh,secret,mfa,log};
}
test("pending, rejected, suspended and missing account cannot sign in",async()=>{
 for(const [args,code] of [[{status:"PENDING"},"PROFILE_PENDING_REVIEW"],[{status:"REJECTED"},"PROFILE_REJECTED"],
   [{accountStatus:"SUSPENDED"},"ACCOUNT_UNAVAILABLE"]]){
  const f=fixture(args);await assert.rejects(f.login(),fail(code));assert.equal(f.sessions.size,0);
 }
 const missing=fixture();
 await assert.rejects(missing.login({email:"absent@example.test"}),fail("INVALID_CREDENTIALS"));
 await assert.rejects(missing.login({password:"wrong"}),fail("INVALID_CREDENTIALS"));
 await assert.rejects(missing.login({role:"ADMIN"}),fail("INVALID_CREDENTIALS"));
});
test("production rejects DEV member proof, accepts real proof, checks live account status",async()=>{
 await assert.rejects(fixture({environment:"production"}).login(),fail("CONTACT_VERIFICATION_REQUIRED"));
 const f=fixture({environment:"production",dev:false});
 const result=await f.login();
 assert.equal((await f.service.authenticate(result.accessToken)).role,"MEMBER");
 f.row.approval_status="PENDING";
 await assert.rejects(f.service.authenticate(result.accessToken),fail("INVALID_SESSION"));
});
test("approved member session and refresh rotation, old token replay revokes current access",async()=>{
 const f=fixture(),a=await f.login();
 assert.equal(a.user.password_hash,undefined);
 assert.equal((await f.service.authenticate(a.accessToken)).user.matrimonyId,"NDM00000001");
 assert.equal([...f.refresh.keys()][0].length,64);
 assert.notEqual([...f.refresh.keys()][0],a.refreshToken);
 const b=await f.service.refresh(a.refreshToken,"local");
 assert.notEqual(b.refreshToken,a.refreshToken);
 await assert.rejects(f.service.refresh(a.refreshToken,"local"),fail("INVALID_SESSION"));
 assert.equal(f.log.at(-1),"COMMIT"); // replay revocation persisted
 await assert.rejects(f.service.authenticate(b.accessToken),fail("INVALID_SESSION"));
});
test("logout revokes current session (also with refresh cookie alone) and is idempotent",async()=>{
 const f=fixture(),a=await f.login(),b=await f.login();
 await f.service.logout({refreshToken:a.refreshToken,ip:"local"});
 await assert.rejects(f.service.authenticate(a.accessToken),fail("INVALID_SESSION"));
 assert.equal((await f.service.authenticate(b.accessToken)).role,"MEMBER");
 await f.service.logout({accessToken:b.accessToken,ip:"local"});
 await f.service.logout({accessToken:b.accessToken,ip:"local"});
 await assert.rejects(f.service.refresh(b.refreshToken,"local"),fail("INVALID_SESSION"));
});
test("admin requires authentic TOTP and rejects same code reuse; no member credentials sent",async()=>{
 const f=fixture({role:"ADMIN"});
 const code=totpAtCounter(f.secret,Math.floor(now/30000));
 await assert.rejects(f.login({totp:code==="000000"?"111111":"000000"}),fail("INVALID_CREDENTIALS"));
 const a=await f.login({totp:code});
 assert.equal((await f.service.authenticate(a.accessToken)).role,"ADMIN");
 assert.equal(a.user.matrimonyId,undefined);
 await assert.rejects(f.login({totp:code}),fail("INVALID_CREDENTIALS"));
});
test("persistent login rate counter prevents new session",async()=>{
 const f=fixture({allowed:false});await assert.rejects(f.login(),fail("AUTH_RATE_LIMITED"));
 assert.equal(f.sessions.size,0);
});
test("existing Batch 5 password hash remains compatible",async()=>{
 const password="Batch6-Test-Only!";
 const hash=await hashPassword(password);
 assert.equal(await verifyPassword(password,hash),true);
 assert.equal(await verifyPassword("incorrect",hash),false);
});
test("admin input validates paging, status, ID and mandatory rejection reason",()=>{
 assert.equal(parseList({}).status,"PENDING");
 assert.equal(parseMatrimonyId("ndm00000001"),"NDM00000001");
 assert.throws(()=>parseList({page:"0"}));assert.throws(()=>parseList({status:"x"}));
 assert.throws(()=>parseReview({decision:"REJECTED",reason:"  "}));
 assert.throws(()=>parseReview({decision:"APPROVED",reviewedBy:7}));
 assert.deepEqual(parseReview({decision:"REJECTED",reason:" Needs correction "}),{decision:"REJECTED",reason:"Needs correction"});
});
function reviewFixture(outcome="APPROVED",failure=null){
 const log=[];
 const client={query:async sql=>{log.push(sql);return {rows:[]};},release(){}};
 const repo={decideProfile:async(db,args)=>{
  assert.equal(db,client);assert.equal(args.adminId,"9");log.push("REVIEW");
  if(failure==="duplicate")throw Object.assign(new Error(),{code:"ND004"});
  return {review_id:"12",matrimony_id:args.matrimonyId,approval_status:outcome,reviewed_at:new Date(now),recipient:"test@example.test"};
 }};
 const notify=async(db,to,id)=>{
  assert.equal(db,client);assert.equal(to,"test@example.test");assert.equal(id,"profile-review:12");log.push("QUEUE");
  if(failure==="queue")throw new Error("queue failure");
  return {queued:true};
 };
 const run=(auth={userId:"9",sessionId:randomUUID(),role:"ADMIN"})=>reviewProfile({
  pool:{connect:async()=>client},auth,environment:"development",matrimonyId:"NDM00000001",
  decision:outcome,reason:outcome==="REJECTED"?"test":null,repo,approved:notify,rejected:notify,
 });
 return {run,log};
}
test("admin decisions and notification queue are one transaction",async()=>{
 for(const status of ["APPROVED","REJECTED"]){
  const f=reviewFixture(status),result=await f.run();
  assert.equal(result.approvalStatus,status);assert.equal(result.notificationQueued,true);
  assert.deepEqual(f.log,["BEGIN","REVIEW","QUEUE","COMMIT"]);
 }
});
test("member forbidden, duplicate review conflicts, failed queue rolls back",async()=>{
 const f=reviewFixture();
 await assert.rejects(f.run({userId:"1",role:"MEMBER"}),fail("FORBIDDEN"));assert.deepEqual(f.log,[]);
 const duplicate=reviewFixture("APPROVED","duplicate");
 await assert.rejects(duplicate.run(),fail("PROFILE_ALREADY_REVIEWED"));assert.deepEqual(duplicate.log,["BEGIN","REVIEW","ROLLBACK"]);
 const failed=reviewFixture("APPROVED","queue");
 await assert.rejects(failed.run(),/queue failure/);assert.deepEqual(failed.log,["BEGIN","REVIEW","QUEUE","ROLLBACK"]);
});

test("admin review detail maps DB master labels, leaves private credentials and photo bytes out",async()=>{
 const {getProfileDetail}=await import("../src/modules/admin/admin.repository.js");
 const db={query:async(sql,args)=>{
  if(sql.includes("to_jsonb(p)"))return {rows:[{
   personal:{approval_status:"PENDING",full_name:"Fictional",gender_id:1,consent_at:"2026-12-29",consent_version:"registration-v1"},
   education:{education_id:4},family:null,partner:null,email:"fiction@example.test",mobile:"+919000000000",
   account_status:"ACTIVE",profile_id:"12",email_verification_mode:"DEV",mobile_verification_mode:"DEV",
   password_hash:"SHOULD_NOT_LEAK",
  }]};
  if(sql.includes("member_profile_languages"))return {rows:[{language_id:2,language_other:null}]};
  if(sql.includes("master_group"))return {rows:[{master_group:"genders",id:1,name:"Female (Bride)"},
    {master_group:"qualifications",id:4,name:"Bachelor's degree"},{master_group:"languages",id:2,name:"Kannada"}]};
  if(sql.includes("member_profile_photos"))return {rows:[{photo_id:"4",position:1,is_primary:true,mime_type:"image/jpeg",size_bytes:100,width:10,height:10,image_data:"SHOULD_NOT_LEAK"}]};
  if(sql.includes("profile_review_history"))return {rows:[]};
  throw new Error("Unexpected query");
 }};
 const result=await getProfileDetail(db,"NDM00000001");
 assert.equal(result.values.gender,1);
 assert.equal(result.labels.gender,"Female (Bride)");
 assert.equal(result.labels.education,"Bachelor's degree");
 assert.deepEqual(result.labels.languages,["Kannada"]);
 assert.equal(result.photos[0].url,"/api/v1/admin/profiles/NDM00000001/photos/4");
 assert.equal(JSON.stringify(result).includes("SHOULD_NOT_LEAK"),false);
});
