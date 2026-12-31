import { loadTemplate,renderEmail,actionUrl } from "./emailTemplates.js";
import { loadNotificationData } from "./notificationData.js";
import { finishClaim } from "./notificationQueue.js";
// Injectable dependencies allow offline tests; no direct provider calls here.
export async function dispatchClaim({pool,row,env,sendEmail,load=loadNotificationData,template=loadTemplate,finish=finishClaim,log=console}){
 const security=row.event_type==="PASSWORD_RESET";
 const enabled=new Set(env.EMAIL_NOTIFICATION_EVENTS.split(",").map(s=>s.trim()).filter(Boolean));
 let outcome="SKIPPED";
 if(security||enabled.has(row.event_type)){
  try{
   // Check eligibility and reconstruct actual event details before rendering.
   const data=await load(pool,row,env);
   if(data){
    const rendered=renderEmail(await template(pool,row.event_type),data,{
      origin:env.FRONTEND_URL,brand:env.EMAIL_FROM_NAME,production:env.NODE_ENV==="production",
    });
    const result=await sendEmail({to:row.recipient,...rendered,category:security?"SECURITY":"NOTIFICATION"});
    if(!["DEV","SMTP"].includes(result.mode))throw Error("Unexpected delivery mode");
    outcome=result.mode==="DEV"?"SIMULATED":"SENT";
    if(security&&result.mode==="DEV"&&env.NODE_ENV!=="production"&&env.EMAIL_MODE==="console"){
      // Local-only test credential. Production never prints the token or URL.
      log.info("[LOCAL TEST ONLY] Password reset link:",actionUrl("PASSWORD_RESET",data,env.FRONTEND_URL));
    }
   }
  }catch(error){
   if(error?.code==="DELIVERY_QUOTA_EXHAUSTED")outcome="DEFER";
   else{outcome="FAILED";log.error("Notification delivery failed; inspect queue status.");}
  }
 }
 // Do not retry uncertain SMTP outcomes. A completion-write failure stops the
 // worker; SENDING remains visible for human review rather than duplicate sends.
 await finish(pool,row,outcome);
 return outcome;
}
