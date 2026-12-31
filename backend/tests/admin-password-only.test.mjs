import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { parseLogin } from "../src/modules/auth/auth.validation.js";
import { checkSession,createAuthService } from "../src/modules/auth/auth.service.js";
import { createSession } from "../src/modules/auth/auth.repository.js";
import { decideProfile } from "../src/modules/admin/admin.repository.js";
import { reviewProfile } from "../src/modules/admin/admin.service.js";
const config={environment:"development",adminMfaMode:"password_only",jwtSecret:"ab".repeat(32),
 rateSecret:"cd".repeat(32),accessSeconds:900,adminSessionSeconds:7200,memberSessionSeconds:604800};
const code=c=>e=>e.code===c;
test("email/password is the only allowed payload in password-only admin mode",()=>{
 const body={email:"admin@example.test",password:"this-is-a-test"};
 assert.deepEqual(parseLogin(body,"ADMIN","password_only"),body);
 assert.throws(()=>parseLogin({...body,totp:"111111"},"ADMIN","password_only"),code("INVALID_LOGIN_INPUT"));
 assert.throws(()=>parseLogin(body,"ADMIN","totp"),code("INVALID_LOGIN_INPUT"));
 assert.throws(()=>parseLogin({...body,role:"ADMIN"},"MEMBER","password_only"),code("INVALID_LOGIN_INPUT"));
});
test("session proof must match configured admin policy and active role",()=>{
 const row={session_id:randomUUID(),user_id:"1",role:"ADMIN",role_at_login:"ADMIN",
   account_status:"ACTIVE",environment:"development",mfa_verified_at:null,mfa_configured:false};
 assert.equal(checkSession(row,config).role,"ADMIN");
 assert.throws(()=>checkSession(row,{...config,adminMfaMode:"totp"}),code("INVALID_SESSION"));
 assert.throws(()=>checkSession({...row,revoked_at:new Date()},config),code("INVALID_SESSION"));
 assert.throws(()=>checkSession({...row,account_status:"SUSPENDED"},config),code("INVALID_SESSION"));
 assert.throws(()=>checkSession({...row,role:"MEMBER"},config),code("INVALID_SESSION"));
 const mfa={...row,mfa_verified_at:new Date(),mfa_configured:true};
 assert.equal(checkSession(mfa,{...config,adminMfaMode:"totp"}).role,"ADMIN");
 assert.throws(()=>checkSession(mfa,config),code("INVALID_SESSION"));
});
test("manual admin with no MFA row signs in, refreshes, logs out; member credentials cannot be used for admin",async()=>{
 const now=Date.now(),admin={user_id:"1",email:"admin@example.test",role:"ADMIN",account_status:"ACTIVE",password_hash:"mock"};
 const sessions=new Map(),tokens=new Map();
 const client={query:async()=>({rows:[]}),release(){}};
 const pool={connect:async()=>client};
 const repo={
   findAccount:async(_db,email,role)=>email===admin.email&&role==="ADMIN"?admin:null,
   lockAccount:async()=>admin,
   lockAdminMfa:async()=>{throw new Error("Must not consult authenticator in password-only mode.");},
   createSession:async(_db,arg)=>{
     assert.equal(arg.mfaVerified,false);
     const row={...admin,session_id:arg.sessionId,role_at_login:arg.role,environment:arg.environment,
       mfa_verified_at:null,mfa_configured:false,expires_at:new Date(now+arg.ttlSeconds*1000)};
     sessions.set(row.session_id,row);return row;
   },
   insertRefreshToken:async(_db,id,hash)=>tokens.set(hash,{session_id:id,used_at:null}),
   findRefreshToken:async(_db,hash)=>tokens.get(hash)??null,
   consumeRefreshToken:async(_db,hash)=>{tokens.get(hash).used_at=new Date(now);return true;},
   getSession:async(_db,id)=>sessions.get(id),
   revokeSession:async(_db,id)=>{sessions.get(id).revoked_at=new Date(now);},
   recordLogin:async()=>{},
 };
 const service=createAuthService({pool,repo,config,now:()=>now,
   passwordVerifier:async(p,h)=>p==="correct-admin"&&h==="mock",limitCounter:async()=>true});
 const login=(overrides={})=>service.login({email:admin.email,password:"correct-admin",role:"ADMIN",ip:"local",...overrides});
 await assert.rejects(login({email:"member@example.test"}),code("INVALID_CREDENTIALS"));
 await assert.rejects(login({password:"wrong"}),code("INVALID_CREDENTIALS"));
 const a=await login();
 assert.equal((await service.authenticate(a.accessToken)).role,"ADMIN");
 assert.equal(a.user.password_hash,undefined);
 const b=await service.refresh(a.refreshToken,"local");
 await service.logout({accessToken:b.accessToken,refreshToken:b.refreshToken,ip:"local"});
 await assert.rejects(service.authenticate(b.accessToken),code("INVALID_SESSION"));
});
test("session repository stores MFA timestamp only after actual verification",async()=>{
 const calls=[],db={query:async(sql,args)=>{calls.push({sql,args});return {rows:[{session_id:"test"}]};}};
 const input={sessionId:randomUUID(),userId:"1",role:"ADMIN",environment:"development",ttlSeconds:7200};
 await createSession(db,{...input,mfaVerified:false});
 await createSession(db,{...input,mfaVerified:true});
 assert.equal(calls[0].args[5],false);assert.equal(calls[1].args[5],true);
 assert.match(calls[0].sql,/CASE WHEN \$6::boolean AND \$3::varchar='ADMIN'/);
});
test("admin review passes server-selected policy to database, preserves audited notification transaction",async()=>{
 const calls=[],db={query:async(sql,args)=>{calls.push({sql,args});return {rows:[{review_id:"1",matrimony_id:"NDM00000001",approval_status:"APPROVED",recipient:"test@example.test"}]};},release(){}};
 const result=await reviewProfile({pool:{connect:async()=>db},auth:{role:"ADMIN",userId:"1",sessionId:randomUUID()},
   environment:"development",matrimonyId:"NDM00000001",decision:"APPROVED",reason:null,adminMfaRequired:false,
   repo:{decideProfile},approved:async()=>({queued:true})});
 assert.equal(result.notificationQueued,true);
 assert.match(calls[1].sql,/review_pending_profile\(\$1,\$2,\$3,\$4,\$5,\$6,\$7\)/);
 assert.equal(calls[1].args[6],false);
 assert.equal(calls.at(-1).sql,"COMMIT");
});
