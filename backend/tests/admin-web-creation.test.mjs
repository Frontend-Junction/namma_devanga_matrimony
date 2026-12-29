import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseAdminCreation, createAdminCreationService } from "../src/modules/admin/adminCreation.service.js";
import { assertLocalAdminBootstrap } from "../src/modules/admin/adminCreation.guard.js";
import { verifyPassword } from "../src/utils/password.js";

const setupCode="a1".repeat(32);
const password="Example-test-only-123";
const body={email:" Admin@Example.test ",password,confirmPassword:password};
const bootstrapBody=body;
const config={adminMfaMode:"password_only",environment:"development",rateSecret:"fe".repeat(32)};
const auth={role:"ADMIN",userId:"5",sessionId:"c0e1c2a4-8d15-41f6-80c1-7da31adeb001"};
function fixture(options={}) {
  const calls=[];
  const row={user_id:"13",email:"admin@example.test",role:"ADMIN",account_status:"ACTIVE"};
  const pool={async query(sql,values){calls.push({sql,values});if(options.error)throw Object.assign(new Error("internal"),{code:options.error});return {rows:[row]};}};
  const create=createAdminCreationService({pool,config:options.config??config,bootstrapEnabled:options.enabled??true,bootstrapCode:options.code??setupCode,
    limitCounter:async()=>options.limited!==true,...(options.realHash?{}:{hasher:async()=> "scrypt-test-hash"})});
  return {calls,create};
}
test("parse accepts only email/password/confirmation, not a browser setup code",()=>{
  const result=parseAdminCreation(body);
  assert.equal(result.email,"admin@example.test");
  assert.equal(result.password,password);
  for (const patch of [{role:"ADMIN"}, {email:"bad"}, {setupCode}, {password:"short",confirmPassword:"short"},
    {confirmPassword:"wrong"}, {password:"a".repeat(129),confirmPassword:"a".repeat(129)}]) {
    assert.throws(()=>parseAdminCreation({...body,...patch}));
  }
});
test("first creation hashes actual password, passes only digest and returns safe metadata",async()=>{
  const {create,calls}=fixture({realHash:true});
  const result=await create({body:bootstrapBody,bootstrap:true,ip:"127.0.0.1"});
  assert.equal(result.role,"ADMIN");
  assert.equal(result.email,"admin@example.test");
  assert.equal(result.accountStatus,"ACTIVE");
  assert.equal(calls.length,1);
  const values=calls[0].values;
  assert.equal(await verifyPassword(password,values[1]),true);
  assert.deepEqual(values[2],createHash("sha256").update(setupCode).digest());
  assert.deepEqual(values.slice(3),[null,null,"development"]);
  assert.ok(!JSON.stringify(calls).includes(password));
  assert.ok(!JSON.stringify(calls).includes(setupCode));
});
test("disabled setup, MFA mode and rate limiting fail before privileged query",async()=>{
  for (const [options,code] of [[{enabled:false},"SETUP_DISABLED"],[{code:""},"SETUP_DISABLED"],[{config:{...config,environment:"production"}},"SETUP_DISABLED"],[{config:{...config,adminMfaMode:"totp"}},"ADMIN_CREATION_DISABLED"],[{limited:true},"ADMIN_CREATION_LIMITED"]]) {
    const {create,calls}=fixture(options);
    await assert.rejects(create({body:bootstrapBody,bootstrap:true,ip:"127.0.0.1"}),error=>error.code===code);
    assert.equal(calls.length,0);
  }
});
test("additional creation refuses member and missing admin session",async()=>{
  const {create,calls}=fixture();
  for (const actor of [null,{...auth,role:"MEMBER"},{role:"ADMIN"}]) {
    await assert.rejects(create({body,bootstrap:false,auth:actor,ip:"127.0.0.1"}),e=>e.code==="FORBIDDEN");
  }
  assert.equal(calls.length,0);
});
test("authenticated creation binds trusted actor/session, no setup digest",async()=>{
  const {create,calls}=fixture({enabled:false});
  await create({body,bootstrap:false,auth,ip:"127.0.0.1"});
  assert.deepEqual(calls[0].values.slice(2),[null,auth.userId,auth.sessionId,"development"]);
});
test("database denies wrong/expired/reused setup, invalid session and duplicate email",async()=>{
  for(const [raw,code,bootstrap] of [["NC001","SETUP_UNAVAILABLE",true],["NC003","FORBIDDEN",false],["23505","ACCOUNT_EXISTS",true]]) {
    const {create}=fixture({error:raw});
    await assert.rejects(create({body:bootstrap?bootstrapBody:body,bootstrap,auth,ip:"127.0.0.1"}),e=>e.code===code);
  }
});
test("migration contains atomic single-use gate, session validation and restricted issuance",()=>{
  const sql=readFileSync(new URL("../database/migrations/devanga/007_admin_web_creation.sql",import.meta.url),"utf8");
  assert.match(sql,/admin_setup_gate g WHERE g.singleton FOR UPDATE/);
  assert.match(sql,/OR EXISTS \(SELECT 1 FROM namma_devanga_matrimony.users u WHERE u.role='ADMIN'\)/);
  assert.match(sql,/SET code_digest=NULL,expires_at=NULL WHERE singleton/);
  assert.match(sql,/s.revoked_at IS NULL AND s.expires_at>clock_timestamp\(\)/);
  assert.match(sql,/REVOKE ALL ON FUNCTION namma_devanga_matrimony.issue_first_admin_setup_code\(\) FROM PUBLIC, namma_devanga_app/);
  assert.match(sql,/GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.create_web_admin/);
});

test("bootstrap HTTP guard permits only direct trusted local development UI",()=>{
  const localConfig={...config,frontendUrl:"http://localhost:5173"};
  function request({origin="http://localhost:5173",host="localhost:5000",ip="127.0.0.1",headers={}}={}){
    const values={origin,host,...headers};
    return {socket:{remoteAddress:ip},headers:values,get:name=>values[name.toLowerCase()]};
  }
  assert.doesNotThrow(()=>assertLocalAdminBootstrap(request(),localConfig,5000));
  for(const change of [{origin:"https://other.example"},{origin:""},{host:"public.example"},
    {ip:"203.0.113.1"},{headers:{"x-forwarded-for":"203.0.113.1"}},{headers:{forwarded:"for=203.0.113.1"}},
    {headers:{"x-real-ip":"203.0.113.1"}}]){
    assert.throws(()=>assertLocalAdminBootstrap(request(change),localConfig,5000),e=>e.code==="LOCAL_SETUP_REQUIRED");
  }
  assert.throws(()=>assertLocalAdminBootstrap(request(),{...localConfig,environment:"production"},5000),e=>e.code==="LOCAL_SETUP_REQUIRED");
  assert.throws(()=>assertLocalAdminBootstrap(request(),{...localConfig,frontendUrl:"https://matrimony.example"},5000),e=>e.code==="LOCAL_SETUP_REQUIRED");
});
