import {createPaymentWorkerPool} from "../config/payment.database.js";
import {paymentConfig as config} from "../config/payment.config.js";
import {runOne} from "../modules/payments/payment.processor.js";
import {schema as ns} from "../modules/payments/payment.constants.js";
let stopping=false,wake;
const stop=()=>{stopping=true;wake?.();};
process.on("SIGINT",stop);process.on("SIGTERM",stop);
async function sleep(ms){await new Promise(resolve=>{const t=setTimeout(resolve,ms);wake=()=>{clearTimeout(t);resolve();};});wake=null;}
async function expiryNotifications(db){
 // One event per type / subscription. Existing email worker applies daily quota.
 await db.query(`INSERT INTO ${ns}.email_notification_queue(recipient,event_type,event_id)
 SELECT u.email,e.event_type,s.subscription_id::text
 FROM ${ns}.member_subscriptions s JOIN ${ns}.member_profiles p USING(profile_id)
 JOIN ${ns}.users u ON u.user_id=p.user_id
 CROSS JOIN LATERAL(VALUES
 ('PLAN_EXPIRING_7D',s.ends_at>clock_timestamp()+interval '1 day' AND s.ends_at<=clock_timestamp()+interval '7 days'),
 ('PLAN_EXPIRING_1D',s.ends_at>clock_timestamp() AND s.ends_at<=clock_timestamp()+interval '1 day'),
 ('PLAN_EXPIRED',s.ends_at<=clock_timestamp() AND s.ends_at>clock_timestamp()-interval '7 days')
 ) e(event_type,should_send)
 WHERE s.status IN ('ACTIVE','EXPIRED') AND s.ends_at IS NOT NULL AND e.should_send
 AND u.email_verified_at IS NOT NULL AND u.account_status='ACTIVE'
 ON CONFLICT DO NOTHING`);
}
let pool,client,locked=false,lastExpiry=0;
try{
 if(config.mode==="disabled")throw new Error("PAYMENTS_DISABLED");
 pool=createPaymentWorkerPool();client=await pool.connect();
 const lockName="namma_devanga_matrimony:payment-worker:"+config.mode;
 const {rows:[r]}=await client.query("SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS locked",[lockName]);
 locked=r.locked;if(!locked)throw new Error("PAYMENT_WORKER_ALREADY_RUNNING");
 console.log("Payment reconciliation worker started:",config.mode);
 do{
  if(Date.now()-lastExpiry>3600000){
   await expiryNotifications(client);lastExpiry=Date.now();
  }
  const worked=await runOne(client,config);
  if(stopping||process.argv.includes("--once"))break;
  await sleep(worked?Math.max(1000,config.pollMs):config.pollMs);
 }while(!stopping);
}catch(e){console.error("Payment worker stopped. Check config, migration and worker logs.");process.exitCode=1;}
finally{
 if(client){
  if(locked)await client.query("SELECT pg_advisory_unlock(hashtextextended($1,0))",["namma_devanga_matrimony:payment-worker:"+config.mode]).catch(()=>{});
  client.release(true);
 }
 if(pool)await pool.end();
}
