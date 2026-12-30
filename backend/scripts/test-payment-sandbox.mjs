// Local-only temporary hosted checkout helper. No React changes and NO live money.
import http from "node:http";
import {randomUUID} from "node:crypto";
import {env} from "../src/config/environment.js";
import {paymentConfig as cfg} from "../src/config/payment.config.js";
import {prompts} from "./terminal-prompts.mjs";
if(env.NODE_ENV!=="development"||cfg.mode!=="test")throw new Error("Sandbox helper requires NODE_ENV=development and PAYMENT_MODE=test.");
const origin=new URL(env.FRONTEND_URL);
if(origin.protocol!=="http:"||!["localhost","127.0.0.1"].includes(origin.hostname)||!origin.port)throw new Error("Use local FRONTEND_URL such as http://localhost:5173.");
const base="http://127.0.0.1:"+env.PORT+"/api/v1";
const p=prompts();let token,id,server;
async function api(path,{method="GET",body,key}={}){
 const headers={"X-NDM-Client":"web"};if(token)headers.Authorization="Bearer "+token;
 if(body!==undefined)headers["Content-Type"]="application/json";if(key)headers["Idempotency-Key"]=key;
 const r=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const x=await r.json();if(!r.ok)throw new Error("API error "+r.status+" ("+(x.code??"UNKNOWN")+")");return x.data;
}
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cashfree Sandbox | Namma Devanga Matrimony</title><style>
body{font:16px system-ui;background:#f8f4ee;color:#311b24;margin:0;display:grid;place-items:center;min-height:100vh}main{box-sizing:border-box;width:min(540px,92%);background:white;border:1px solid #ded4cb;border-radius:20px;padding:32px}h1{font-size:24px;color:#601c35}button{width:100%;border:0;border-radius:10px;background:#601c35;color:white;font:inherit;padding:14px;cursor:pointer}button:disabled{opacity:.5;cursor:default}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f7f4f1;padding:14px;border-radius:10px}p{line-height:1.5}</style>
<script src="https://sdk.cashfree.com/js/v3/cashfree.js"></script></head><body><main><h1>Cashfree sandbox checkout</h1><p>Test money only. Do not enter real bank, UPI PIN or card details. Use Cashfree's published test payment data. This is a temporary development helper, not your production UI.</p><pre id="status">Loading order…</pre><button id="pay" disabled>Open secure test checkout</button><p id="message"></p><script src="/helper.js"></script></main></body></html>`;
const js=`let current=null; const status=document.querySelector("#status"),pay=document.querySelector("#pay"),msg=document.querySelector("#message");
async function refresh(){try{const res=await fetch("/state",{cache:"no-store"});if(!res.ok)throw Error("status");const x=await res.json();current=x;status.textContent="Order: "+x.orderId+"\\nPlan: "+x.planName+"\\nAmount: ₹"+x.amountInr+"\\nStatus: "+x.status+"\\nMembership: "+(x.subscriptionId||"Not activated")+"\\nTransaction: "+(x.transactions.find(t=>t.status==="SUCCESS")?.transactionId||"Not confirmed");pay.disabled=!(x.status==="PENDING"&&x.paymentSessionId&&x.isTestPayment);}catch{msg.textContent="Status unavailable. Check server and worker. Do not pay again."}}
pay.addEventListener("click",async()=>{if(!current?.paymentSessionId||!current.isTestPayment)return;pay.disabled=true;try{await Cashfree({mode:"sandbox"}).checkout({paymentSessionId:current.paymentSessionId,redirectTarget:"_self"});}catch{msg.textContent="Checkout did not open. Check Cashfree sandbox domain settings.";await refresh();}});refresh();setInterval(refresh,3000);`;
try{
 const email=(await p.ask("Approved fictional member email (@example.test): ")).trim().toLowerCase();
 if(!/^[^\s@]+@example\.test$/.test(email))throw new Error("Fictional test account required.");
 const password=await p.secret("Member password (hidden): ");
 token=(await api("/auth/login",{method:"POST",body:{email,password}})).accessToken;
 const options=await api("/payments/options");if(!options.purchaseAvailable)throw new Error("Configure sandbox account and worker first.");
 const plans=(await api("/members/membership/plans")).plans;
 for(const plan of plans)console.log(plan.planCode,"INR",plan.priceInr);
 const code=(await p.ask("Choose a published plan code, or enter existing ndm_ order ID: ")).trim();
 if(/^ndm_[a-f0-9]{32}$/.test(code)){id=code;await api("/payments/orders/"+id);}
 else{
  const plan=plans.find(x=>x.planCode===code&&x.purchaseAvailable);if(!plan)throw new Error("Unknown/unavailable plan.");
  if((await p.ask("Type SANDBOX to create simulated INR "+plan.priceInr+" order: ")).trim()!=="SANDBOX")throw new Error("Cancelled.");
  const order=await api("/payments/orders",{method:"POST",body:{planCode:code},key:randomUUID()});id=order.orderId;
 }
 console.log("Sandbox order ID:",id);
 server=http.createServer(async(req,res)=>{
  res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  if(req.method!=="GET"||req.headers.host!==origin.host||req.headers["sec-fetch-site"]==="cross-site"&&req.url==="/state"){
   res.writeHead(403);res.end();return;
  }
  const path=new URL(req.url,origin).pathname;
  if(path==="/state"){
   try{const data=await api("/payments/orders/"+id);res.writeHead(200,{"Content-Type":"application/json"});res.end(JSON.stringify(data));}
   catch{res.writeHead(503);res.end();}
  }else if(path==="/helper.js"){res.writeHead(200,{"Content-Type":"text/javascript; charset=utf-8"});res.end(js);}
  else if(path==="/"||path==="/payment-status"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(html);}
  else{res.writeHead(404);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(Number(origin.port),origin.hostname,resolve);});
 console.log("Open "+origin.origin+" in your local browser. Stop Vite first if it uses this port.");
 console.log("Keep backend and payment worker running. Cashfree sandbox domain must be accepted. Press Ctrl+C to finish.");
 await new Promise(resolve=>{const timer=setTimeout(resolve,12*60000);process.once("SIGINT",()=>{clearTimeout(timer);resolve();});process.once("SIGTERM",()=>{clearTimeout(timer);resolve();});});
}catch(e){console.error("Sandbox validation stopped:",e.message);process.exitCode=1;}
finally{if(server?.listening)server.close();if(token)await api("/auth/logout",{method:"POST"}).catch(()=>{});p.close();}
