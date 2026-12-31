// Private LIVE staging checkout helper. Requires approved merchant, HTTPS reverse proxy,
// separate database, real verified pilot member and explicit payment confirmation.
import http from "node:http";
import {randomUUID,randomBytes,timingSafeEqual} from "node:crypto";
import {env} from "../src/config/environment.js";
import {paymentConfig as cfg} from "../src/config/payment.config.js";
import {prompts} from "./terminal-prompts.mjs";
if(env.NODE_ENV!=="production"||cfg.mode!=="live"||cfg.publicLive||cfg.pauseNew||cfg.liveMaxPaise>1000||!cfg.pilot)
 throw new Error("Private live pilot only: production profile, live opt-in, private member gate and cap <= INR 10.");
const localPort=Number(process.env.PAYMENT_PILOT_CHECKOUT_PORT??5173);
if(!Number.isInteger(localPort)||localPort<1024||localPort>65535)throw new Error("Invalid pilot checkout port.");
const pass=randomBytes(24).toString("base64url");
const expected=Buffer.from("Basic "+Buffer.from("pilot:"+pass).toString("base64"));
function authorized(req){
 const supplied=Buffer.from(req.headers.authorization??"");
 return req.headers["x-forwarded-proto"]==="https"&&supplied.length===expected.length&&timingSafeEqual(supplied,expected);
}
const origin=new URL(env.FRONTEND_URL);
if(origin.protocol!=="https:"||["localhost","127.0.0.1"].includes(origin.hostname))throw new Error("Approved public HTTPS pilot origin required.");
const base="http://127.0.0.1:"+env.PORT+"/api/v1";
const p=prompts();let token,id,server;
async function api(path,{method="GET",body,key}={}){
 const headers={"X-NDM-Client":"web"};if(token)headers.Authorization="Bearer "+token;
 if(body!==undefined)headers["Content-Type"]="application/json";if(key)headers["Idempotency-Key"]=key;
 const r=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const x=await r.json();if(!r.ok)throw new Error("API error "+r.status+" ("+(x.code??"UNKNOWN")+")");return x.data;
}
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cashfree Private Live Pilot | Namma Devanga Matrimony</title><style>
body{font:16px system-ui;background:#f8f4ee;color:#311b24;margin:0;display:grid;place-items:center;min-height:100vh}main{box-sizing:border-box;width:min(540px,92%);background:white;border:1px solid #ded4cb;border-radius:20px;padding:32px}h1{font-size:24px;color:#601c35}button{width:100%;border:0;border-radius:10px;background:#601c35;color:white;font:inherit;padding:14px;cursor:pointer}button:disabled{opacity:.5;cursor:default}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f7f4f1;padding:14px;border-radius:10px}p{line-height:1.5}</style>
<script src="https://sdk.cashfree.com/js/v3/cashfree.js"></script></head><body><main><h1>Cashfree private LIVE checkout</h1><p>REAL MONEY. Only proceed if the merchant has authorized this low-value pilot. Cashfree handles all payment details. This is not a public checkout.</p><pre id="status">Loading order…</pre><button id="pay" disabled>Open secure live checkout</button><p id="message"></p><script src="/helper.js"></script></main></body></html>`;
const js=`let current=null; const status=document.querySelector("#status"),pay=document.querySelector("#pay"),msg=document.querySelector("#message");
async function refresh(){try{const res=await fetch("/state",{cache:"no-store"});if(!res.ok)throw Error("status");const x=await res.json();current=x;status.textContent="Order: "+x.orderId+"\\nPlan: "+x.planName+"\\nAmount: ₹"+x.amountInr+"\\nStatus: "+x.status+"\\nMembership: "+(x.subscriptionId||"Not activated")+"\\nTransaction: "+(x.transactions.find(t=>t.status==="SUCCESS")?.transactionId||"Not confirmed");pay.disabled=!(x.status==="PENDING"&&x.paymentSessionId&&!x.isTestPayment);}catch{msg.textContent="Status unavailable. Check server and worker. Do not pay again."}}
pay.addEventListener("click",async()=>{if(!current?.paymentSessionId||current.isTestPayment)return;pay.disabled=true;try{await Cashfree({mode:"production"}).checkout({paymentSessionId:current.paymentSessionId,redirectTarget:"_self"});}catch{msg.textContent="Checkout did not open. Check Cashfree live domain settings.";await refresh();}});refresh();setInterval(refresh,3000);`;
try{
 const email=(await p.ask("Approved real pilot member email: ")).trim().toLowerCase();
 const password=await p.secret("Member password (hidden): ");
 const login=await api("/auth/login",{method:"POST",body:{email,password}});token=login.accessToken;
 if(login.user.userId!==cfg.pilot)throw new Error("Only the configured approved pilot member may use this helper.");
 const options=await api("/payments/options");if(!options.purchaseAvailable)throw new Error("Configure live pilot account and worker first.");
 const plans=(await api("/members/membership/plans")).plans;
 for(const plan of plans.filter(p=>p.planCode==="PRIVATE_PILOT"))console.log(plan.planCode,"INR",plan.priceInr);
 const code=(await p.ask("Type PRIVATE_PILOT or an existing pilot order ID: ")).trim();
 if(/^ndm_[a-f0-9]{32}$/.test(code)){id=code;const o=await api("/payments/orders/"+id);if(o.planCode!=="PRIVATE_PILOT"||o.isTestPayment||o.amountPaise>1000)throw new Error("Only a live pilot order is accepted.");}
 else{
  const plan=plans.find(x=>x.planCode===code&&x.purchaseAvailable);if(!plan||plan.planCode!=="PRIVATE_PILOT"||plan.pricePaise>1000)throw new Error("Pilot plan missing or exceeds cap.");
  if((await p.ask("REAL transaction. Fees may apply. Type CREATE LIVE ORDER to reserve INR "+plan.priceInr+": ")).trim()!=="CREATE LIVE ORDER")throw new Error("Cancelled.");
  const order=await api("/payments/orders",{method:"POST",body:{planCode:code},key:randomUUID()});id=order.orderId;
 }
 console.log("LIVE PILOT order ID:",id);
 server=http.createServer(async(req,res)=>{
  res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  if(!authorized(req)){res.writeHead(401,{"WWW-Authenticate":'Basic realm="Private Namma Matrimony Pilot"'});res.end();return;}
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
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(localPort,"127.0.0.1",resolve);});
 console.log("Configure HTTPS reverse proxy for "+origin.origin+" to 127.0.0.1:"+localPort+"; preserve Host and overwrite X-Forwarded-Proto=https.");
 console.log("Open approved HTTPS origin. Temporary browser Basic auth username: pilot; password: "+pass);
 console.log("Keep backend and worker running. Restrict staging network access, never share pilot password, press Ctrl+C to finish.");
 await new Promise(resolve=>{const timer=setTimeout(resolve,12*60000);process.once("SIGINT",()=>{clearTimeout(timer);resolve();});process.once("SIGTERM",()=>{clearTimeout(timer);resolve();});});
}catch(e){console.error("Live pilot validation stopped:",e.message);process.exitCode=1;}
finally{if(server?.listening)server.close();if(token)await api("/auth/logout",{method:"POST"}).catch(()=>{});p.close();}
