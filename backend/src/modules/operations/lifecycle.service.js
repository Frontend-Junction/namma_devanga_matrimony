import {withTransaction} from "../../utils/transaction.js";
import {paymentEnvironment} from "./operations.repository.js";
const ns="namma_devanga_matrimony";
async function bounded(pool,config,fn){
 return withTransaction(pool,async db=>{
   await db.query("SELECT set_config('statement_timeout',$1,true)",[String(config.statementTimeoutMs)+"ms"]);
   await db.query("SELECT set_config('lock_timeout','3s',true)");
   return fn(db);
 });
}
export async function runJobBatch(pool,config,environment){
 const {rows:[r]}=await bounded(pool,config,db=>db.query(`SELECT * FROM ${ns}.process_membership_lifecycle_jobs($1,$2)`,[config.batchSize,environment]));
 if(!r)throw new Error("Membership lifecycle job result missing.");
 return {processed:Number(r.processed),queued:Number(r.queued),expired:Number(r.expired),skipped:Number(r.skipped)};
}
export async function runLifecyclePoll(pool,config,environment,{stopping=()=>false}={}){
 const total={processed:0,queued:0,expired:0,skipped:0};
 for(let i=0;i<config.maxBatches&&!stopping();i++){
  const r=await runJobBatch(pool,config,environment);
  for(const k of Object.keys(total))total[k]+=r[k];
  if(r.processed<config.batchSize)break;
 }
 return total;
}
export async function refreshDashboard(pool,config,environment){
 const {rows:[r]}=await bounded(pool,config,db=>db.query(`SELECT ${ns}.refresh_operations_dashboard($1) AS refreshed`,[paymentEnvironment(environment)]));
 return r?.refreshed===true;
}
