import pool,{closeDatabase} from "../config/database.js";
import { env } from "../config/environment.js";
import { sendEmail,emailDeliveryMode } from "../services/email.service.js";
import { claimImmediate,claimDigest } from "../modules/notifications/notificationQueue.js";
import { dispatchClaim } from "../modules/notifications/notificationDispatch.js";

let stopping=false,pauseTimer,wake;
function stop(){stopping=true;clearTimeout(pauseTimer);wake?.();}
process.on("SIGINT",stop);process.on("SIGTERM",stop);
try{
 emailDeliveryMode();
 do{
  // Immediate events first, but reserve a digest opportunity each poll. Every
  // invocation is bounded; provider quota, not process count, limits delivery.
  for(let i=0;i<19&&!stopping;i++){
   const row=await claimImmediate(pool);if(!row)break;
   const outcome=await dispatchClaim({pool,row,env,sendEmail});
   if(outcome==="DEFER")break;
  }
  if(!stopping){
   const digest=await claimDigest(pool,env.EMAIL_INTEREST_DIGEST_HOUR_IST);
   if(digest)await dispatchClaim({pool,row:digest,env,sendEmail});
  }
  if(process.argv.includes("--once")||stopping)break;
  await new Promise(resolve=>{wake=resolve;pauseTimer=setTimeout(resolve,env.EMAIL_WORKER_POLL_MS);});
  wake=undefined;pauseTimer=undefined;
 }while(!stopping);
}catch(error){
 console.error("Email worker stopped; inspect configuration and queue.",error?.code??"UNKNOWN");
 process.exitCode=1;
}finally{await closeDatabase();}
