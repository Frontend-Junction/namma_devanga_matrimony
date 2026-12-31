import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {queueNotification} from "../src/services/notification.service.js";
import {listProfiles} from "../src/modules/admin/admin.repository.js";
import {parseList} from "../src/modules/admin/admin.validation.js";
import * as repo from "../src/modules/operations/operations.repository.js";
import {createOperationsService} from "../src/modules/operations/operations.service.js";
const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");

test("notification binding uses same explicit varchar type at both SQL occurrences",async()=>{
 for(const eventType of ["PROFILE_APPROVED","PROFILE_REJECTED","INTEREST_RECEIVED"]){
  const client={query:async(sql,args)=>{
   assert.equal((sql.match(/\$2::varchar/g)||[]).length,2);
   assert.match(sql,/ON CONFLICT DO NOTHING/);
   assert.equal(args[1],eventType);
   return {rows:[{notification_id:"1"}]};
  }};
  assert.equal((await queueNotification(client,{to:"fixture@example.test",eventType,eventId:"fixture:1"})).queued,true);
 }
});
test("admin overview prefers live counters even when saved snapshot is out of date",async()=>{
 const live={total:2,pending:1,approved:1,rejected:0};
 const d=await repo.dashboard({query:async(sql,args)=>{
  assert.match(sql,/admin_profile_totals/);assert.deepEqual(args,["test"]);
  return {rows:[{calculated_at:"old",metrics:{profiles:{total:0},payments:{paid:7}},profiles:live}]};
 }},"development");
 assert.deepEqual(d.metrics.profiles,live);assert.equal(d.metrics.payments.paid,7);
 assert.equal(d.calculatedAt,"old");
});
test("list gets bounded status totals from the counter and uses exact ID filters",async()=>{
 let queries=[];
 const db={query:async(sql,args)=>{queries.push([sql,args]);return {rows:sql.includes("AS total")?[{total:"10"}]:[]};}};
 const list=await listProfiles(db,{status:"PENDING",page:3,pageSize:20,matrimonyId:null});
 assert.equal(list.total,10);assert.deepEqual(queries[0][1],["PENDING",20,40]);assert.match(queries[1][0],/admin_profile_totals/);
 queries=[];
 await listProfiles(db,{status:"ALL",page:1,pageSize:20,matrimonyId:"NDM00000001"});
 assert.deepEqual(queries[0][1],["NDM00000001",20,0]);assert.match(queries[1][0],/p\.matrimony_id=\$1/);
 assert.equal(parseList({page:"25000"}).page,25000);assert.throws(()=>parseList({unknown:"true"}));
});
test("administrator refresh is role protected and uses the server-selected payment environment",async()=>{
 const calls=[];
 const client={query:async(sql,args)=>{calls.push([sql,args]);return {rows:[{refreshed:true}]};},release(){}};
 const svc=createOperationsService({pool:{connect:async()=>client},environment:"production",adminMfaRequired:true});
 await assert.rejects(svc.refreshDashboard({role:"MEMBER",userId:"2",sessionId:"x"}),e=>e.code==="FORBIDDEN");
 assert.equal(calls.length,0);
 assert.deepEqual(await svc.refreshDashboard({role:"ADMIN",userId:"1",sessionId:"x"}),{refreshed:true});
 assert.deepEqual(calls.find(([sql])=>sql.includes("refresh_operations_dashboard"))[1],["live"]);
 assert.equal(calls.at(-1)[0],"COMMIT");
});
test("subscription status filters match effective status displayed in the UI",async()=>{
 for(const status of ["ACTIVE","EXPIRED","CANCELLED","SCHEDULED"]){
  let observed;
  await repo.subscriptions({query:async(sql,args)=>{observed=sql;assert.deepEqual(args,[26]);return {rows:[]};}},{status,before:null,limit:25,matrimonyId:null});
  assert.match(observed,/WHERE/);
  if(status==="EXPIRED")assert.match(observed,/s\.ends_at<=CURRENT_TIMESTAMP/);
  if(status==="SCHEDULED")assert.match(observed,/s\.starts_at>CURRENT_TIMESTAMP/);
 }
});
test("migration keeps counters and audit transactional and grants settlement reads only",()=>{
 const sql=read("../database/migrations/devanga/016_admin_dashboard_consistency.sql");
 assert.match(sql,/AFTER INSERT OR DELETE OR UPDATE OF approval_status/);
 assert.match(sql,/AFTER INSERT ON namma_devanga_matrimony\.profile_review_history/);
 assert.match(sql,/GRANT SELECT\(order_id,settlement_id,provider_payment_id/);
 assert.doesNotMatch(sql,/GRANT (?:INSERT|UPDATE|DELETE)[^;]*payment_settlements/);
 assert.doesNotMatch(sql,/UPDATE namma_devanga_matrimony\.payment_orders/);
});
