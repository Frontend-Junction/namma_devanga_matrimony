import {createHash} from "node:crypto";
import {AppError} from "../../utils/apiResponse.js";
import {ACCOUNT_CODE,PLAN_CODE,ORDER_ID,UUID,MAX_PAISE} from "./payment.constants.js";
const invalid = () => new AppError("Invalid payment request.",400,"INVALID_PAYMENT_INPUT");
export const unavailable = () => new AppError("Payments are temporarily unavailable.",503,"PAYMENTS_UNAVAILABLE");
export function intValue(source,name,fallback,min,max){
 const s=source[name]??String(fallback);
 if(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s))||Number(s)<min||Number(s)>max) throw new Error("Invalid "+name);
 return Number(s);
}
function bool(source,name,def=false){
 const v=source[name]??String(def);if(!["true","false"].includes(v))throw new Error("Invalid "+name);return v==="true";
}
function httpsOrigin(v){
 try{const u=new URL(v);if(u.protocol==="https:"&&u.origin===v&&!u.username&&!u.password)return v;}catch{}
 throw new Error("Use a public HTTPS origin for PAYMENT_PUBLIC_API_ORIGIN.");
}
export function parsePaymentConfig(source,env){
 const mode=env.PAYMENT_MODE;
 const allowLive=bool(source,"PAYMENT_LIVE_ENABLED");
 const publicLive=bool(source,"PAYMENT_LIVE_PUBLIC");
 const pilot=source.PAYMENT_LIVE_PILOT_USER_ID??"";
 const pauseNew=bool(source,"PAYMENT_PAUSE_NEW");
 const refundEnabled=bool(source,"PAYMENT_REFUNDS_ENABLED");
 const publicApiOrigin=source.PAYMENT_PUBLIC_API_ORIGIN?httpsOrigin(source.PAYMENT_PUBLIC_API_ORIGIN):null;
 if(!["disabled","test","live"].includes(mode))throw new Error("Invalid PAYMENT_MODE");
 if(mode==="test"&&env.NODE_ENV==="production")throw new Error("Sandbox cannot run in production.");
 if(mode==="live"&&(env.NODE_ENV!=="production"||!allowLive||!env.FRONTEND_URL.startsWith("https://")||!publicApiOrigin||
 (!publicLive&&!/^[1-9]\d{0,18}$/.test(pilot))))throw new Error("Live payment safety configuration incomplete.");
 if(mode!=="live"&&(allowLive||publicLive||pilot))throw new Error("Live switches must be disabled outside live mode.");
 return Object.freeze({mode,environment:env.NODE_ENV,frontendUrl:env.FRONTEND_URL,publicApiOrigin,pauseNew,publicLive,pilot,
 refundEnabled,expiryMinutes:intValue(source,"PAYMENT_ORDER_EXPIRY_MINUTES",30,10,60),
 pollMs:intValue(source,"PAYMENT_WORKER_POLL_MS",2000,1000,60000),
 timeoutMs:intValue(source,"PAYMENT_HTTP_TIMEOUT_MS",12000,3000,30000),
 verifySeconds:intValue(source,"PAYMENT_VERIFY_INTERVAL_SECONDS",30,15,300),
 liveMaxPaise:intValue(source,"PAYMENT_MAX_LIVE_PAISE",1000000,100,MAX_PAISE)});
}
export function assertCanCreate(config,userId){
 if(config.mode==="disabled"||config.pauseNew)throw unavailable();
 if(config.mode==="live"&&!config.publicLive&&String(userId)!==config.pilot)
  throw new AppError("Live checkout is not available for this member.",403,"PAYMENT_PILOT_RESTRICTED");
}
export function parseCreate(body,key){
 if(!body||Array.isArray(body)||typeof body!=="object"||Object.keys(body).length!==1||typeof body.planCode!=="string"||
 !PLAN_CODE.test(body.planCode)||body.planCode==="FREE"||typeof key!=="string"||!UUID.test(key))throw invalid();
 return {planCode:body.planCode,key:key.toLowerCase()};
}
export function parseOrderId(id){if(typeof id!=="string"||!ORDER_ID.test(id))throw invalid();return id;}
export function parseAccountCode(code){if(typeof code!=="string"||!ACCOUNT_CODE.test(code))throw invalid();return code;}
export function readCashfreeCredentials(account,source=process.env){
 if(!account||account.provider_code!=="CASHFREE"||!ACCOUNT_CODE.test(account.account_code)||!["test","live"].includes(account.environment))throw unavailable();
 try{
  const value=JSON.parse(source["PAYMENT_ACCOUNT_"+account.account_code]??"");
  if(!value||Array.isArray(value)||value.environment!==account.environment||
   typeof value.clientId!=="string"||typeof value.clientSecret!=="string"||
   !/^[\x21-\x7e]{8,256}$/.test(value.clientId)||!/^[\x21-\x7e]{8,512}$/.test(value.clientSecret)||
   /replace|placeholder|your[_-]/i.test(value.clientId)||/replace|placeholder|your[_-]/i.test(value.clientSecret))throw new Error();
  return {clientId:value.clientId,clientSecret:value.clientSecret};
 }catch{throw unavailable();}
}
export const merchantFingerprint=(account,credentials)=>createHash("sha256").update(account.environment+"\0"+credentials.clientId).digest("hex");
export function paise(value){
 if(typeof value!=="string"&&typeof value!=="number")throw new Error("INVALID_PROVIDER_AMOUNT");
 const s=String(value);
 if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(s))throw new Error("INVALID_PROVIDER_AMOUNT");
 const [whole,decimal=""]=s.split(".");
 const n=Number(whole)*100+Number(decimal.padEnd(2,"0"));
 if(!Number.isSafeInteger(n)||n>MAX_PAISE)throw new Error("INVALID_PROVIDER_AMOUNT");
 return n;
}
export function storedPaise(v){const n=Number(v);if(!Number.isSafeInteger(n)||n<1||n>MAX_PAISE)throw new Error("INVALID_STORED_AMOUNT");return n;}
export function safeReference(value,limit=100){
 if(typeof value==="number"&&Number.isSafeInteger(value))value=String(value);
 return typeof value==="string"&&value.length<=limit&&/^[A-Za-z0-9_.:@/-]+$/.test(value)?value:null;
}
