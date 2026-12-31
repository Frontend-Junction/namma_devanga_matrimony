import pool,{closeDatabase} from "../config/database.js";
import {env} from "../config/environment.js";
import {parseLifecycleConfig} from "../modules/operations/lifecycle.config.js";
import {runLifecyclePoll,refreshDashboard} from "../modules/operations/lifecycle.service.js";
let stopping=false,timer,wake;
function stop(){stopping=true;clearTimeout(timer);wake?.();}
process.on("SIGINT",stop);process.on("SIGTERM",stop);
const once=process.argv.includes("--once");
try{
 const config=parseLifecycleConfig();
 if(!config.enabled){console.log("Membership lifecycle worker disabled.");}
 else{
  console.log("Membership lifecycle worker started. No payments or SMTP calls.");
  let nextRefresh=0;
  do{
   let failed=false;
   try{
    const result=await runLifecyclePoll(pool,config,env.NODE_ENV,{stopping:()=>stopping});
    if(result.processed||once)console.log("Lifecycle jobs:",JSON.stringify(result));
   }catch(e){failed=true;console.error("Lifecycle polling failed:",e?.code??"UNAVAILABLE");}
   if(!stopping&&Date.now()>=nextRefresh){
    try{
     const ok=await refreshDashboard(pool,config,env.NODE_ENV);
     if(ok){nextRefresh=Date.now()+config.snapshotMs;if(once)console.log("Dashboard snapshot refreshed.");}
     else if(once){failed=true;console.error("Another process is refreshing the dashboard.");}
    }catch(e){failed=true;console.error("Dashboard refresh failed:",e?.code??"UNAVAILABLE");}
   }
   if(once){if(failed)process.exitCode=1;break;}
   if(stopping)break;
   await new Promise(resolve=>{wake=resolve;timer=setTimeout(resolve,failed?Math.max(config.pollMs,30000):config.pollMs);});
   wake=undefined;timer=undefined;
  }while(!stopping);
 }
}catch(e){console.error("Membership lifecycle worker stopped. Check its settings and migration.",e?.code??"CONFIGURATION");process.exitCode=1;}
finally{await closeDatabase();}
