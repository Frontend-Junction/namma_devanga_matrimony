import {createHmac,timingSafeEqual} from "node:crypto";
import {ORDER_ID,STATUSES,UUID} from "../payment.constants.js";
import {paise,storedPaise,safeReference} from "../payment.validation.js";

export const API_VERSION="2025-01-01";
const bases={test:"https://sandbox.cashfree.com/pg",live:"https://api.cashfree.com/pg"};
export class GatewayError extends Error{
 constructor(code,status=0){super(code);this.code=code;this.status=status;}
}
export const notFound=e=>e instanceof GatewayError&&e.status===404;
export function verifyWebhook(raw,timestamp,signature,secret,now=Date.now(),maxAge=24*3600*1000){
 if(!Buffer.isBuffer(raw)||!/^\d{13}$/.test(timestamp??"")||typeof signature!=="string"||!/^[-+A-Za-z0-9/]{43}=$/.test(signature))return false;
 const t=Number(timestamp);
 if(t>now+300000||now-t>maxAge)return false;
 const expected=createHmac("sha256",secret).update(timestamp).update(raw).digest();
 const actual=Buffer.from(signature,"base64");
 return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
const pathId=id=>{if(!ORDER_ID.test(id))throw new GatewayError("INVALID_ORDER");return encodeURIComponent(id);};
const positiveId=v=>safeReference(v);
export function orderPayload(o){
 const meta={return_url:o.return_url,payment_methods:o.methods};
 if(o.notify_url)meta.notify_url=o.notify_url;
 return {order_id:o.order_id,order_amount:storedPaise(o.amount_paise)/100,order_currency:"INR",
 customer_details:{customer_id:"ndm_"+String(o.user_id),customer_phone:o.customer_phone},
 order_expiry_time:new Date(o.expires_at).toISOString(),order_meta:meta};
}
export function validateOrder(o,remote){
 const id=positiveId(remote?.cf_order_id);
 if(!id||remote.order_id!==o.order_id||paise(remote.order_amount)!==storedPaise(o.amount_paise)||remote.order_currency!=="INR"||
 (o.provider_order_id&&o.provider_order_id!==id))throw new GatewayError("ORDER_MISMATCH");
 if(!["ACTIVE","PAID","EXPIRED","TERMINATED","TERMINATION_REQUESTED"].includes(remote.order_status))
  throw new GatewayError("UNKNOWN_ORDER_STATUS");
 // Compare returned customer identity where the provider includes customer_details.
 if(remote.customer_details?.customer_id!=="ndm_"+String(o.user_id))throw new GatewayError("CUSTOMER_MISMATCH");
 return {id,status:remote.order_status,session:typeof remote.payment_session_id==="string"&&remote.payment_session_id.length<=2048&&
 /^session_[A-Za-z0-9_=-]+$/.test(remote.payment_session_id)?remote.payment_session_id:null};
}
export function validateAttempts(o,attempts){
 if(!Array.isArray(attempts)||attempts.length>1000)throw new GatewayError("INVALID_PAYMENT_LIST");
 const seen=new Set();
 return attempts.map(p=>{
  const id=positiveId(p?.cf_payment_id);
  if(!id||seen.has(id)||p.order_id!==o.order_id||p.payment_currency!=="INR"||!STATUSES.has(p.payment_status))throw new GatewayError("PAYMENT_MISMATCH");
  seen.add(id);
  const amount=paise(p.payment_amount);
  const method=typeof p.payment_group==="string"&&/^[a-z_]{1,40}$/.test(p.payment_group)?p.payment_group:null;
  const allowed=(method==="upi"||method==="upi_credit_card")?o.methods.includes("upi"):
   (method==="credit_card"||method==="debit_card")?o.methods.includes("cc"):false;
  // Standard immediate capture (no pre-authorisation). Explicit false always rejects.
  return {id,amount,currency:"INR",status:p.payment_status,captured:p.payment_status==="SUCCESS"&&(p.is_captured===undefined||p.is_captured===true),
   allowed,method,bankReference:safeReference(p.bank_reference)};
 });
}
export function classifyOrder(order,attempts,expected){
 const paid=attempts.filter(p=>p.status==="SUCCESS");
 if(order.status==="PAID"){
  if(paid.length===1&&paid[0].captured&&paid[0].allowed&&paid[0].amount===expected&&!attempts.some(p=>p.status==="PENDING"))return "FULFILL";
  return "REVIEW";
 }
 if(paid.length)return "REVIEW";
 if(["EXPIRED","TERMINATED"].includes(order.status)&&!attempts.some(p=>p.status==="PENDING"))return "EXPIRED";
 return "PENDING";
}
export function createCashfreeProvider({account,credentials,timeoutMs,fetchImpl=fetch}){
 const base=bases[account.environment];if(!base)throw new GatewayError("INVALID_GATEWAY_ENV");
 async function request(method,path,body,key){
  try{
   const headers={"Accept":"application/json","Content-Type":"application/json","x-api-version":API_VERSION,
    "x-client-id":credentials.clientId,"x-client-secret":credentials.clientSecret};
   if(key){if(!UUID.test(key))throw new GatewayError("INVALID_IDEMPOTENCY_KEY");headers["x-idempotency-key"]=key;}
   const r=await fetchImpl(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),
    redirect:"error",signal:AbortSignal.timeout(timeoutMs)});
   if(!r.ok)throw new GatewayError("GATEWAY_HTTP_"+r.status,r.status);
   // Provider response bodies can contain private data; never log or persist raw payloads.
   return await r.json();
  }catch(e){if(e instanceof GatewayError)throw e;throw new GatewayError("GATEWAY_UNAVAILABLE");}
 }
 return {
  createOrder:(o,key)=>request("POST","/orders",orderPayload(o),key),
  getOrder:id=>request("GET","/orders/"+pathId(id)),
  getPayments:id=>request("GET","/orders/"+pathId(id)+"/payments"),
  listRefunds:id=>request("GET","/orders/"+pathId(id)+"/refunds"),
  getRefund:(id,rid)=>request("GET","/orders/"+pathId(id)+"/refunds/"+encodeURIComponent(rid)),
  createRefund:(o,r)=>request("POST","/orders/"+pathId(o.order_id)+"/refunds",
   {refund_id:r.refund_id,refund_amount:storedPaise(r.amount_paise)/100,refund_note:"Membership refund",refund_speed:"STANDARD"},r.operation_key),
  getSettlement:id=>request("GET","/orders/"+pathId(id)+"/settlements")
 };
}
export function validateRefund(o,r,remote,expectedPaymentId){
 if(Array.isArray(remote)&&remote.length===1)remote=remote[0];
 if(!remote||remote.order_id!==o.order_id||remote.refund_id!==r.refund_id||
 remote.refund_currency!=="INR"||paise(remote.refund_amount)!==storedPaise(r.amount_paise)||
 positiveId(remote.cf_payment_id)!==expectedPaymentId||!positiveId(remote.cf_refund_id))throw new GatewayError("REFUND_MISMATCH");
 const status=remote.refund_status==="SUCCESS"?"SUCCESS":
  ["PENDING","ONHOLD","ON_HOLD"].includes(remote.refund_status)?"PENDING":"REVIEW";
 return {status,id:positiveId(remote.cf_refund_id),arn:safeReference(remote.refund_arn)};
}
