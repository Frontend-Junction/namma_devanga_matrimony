import {test} from "node:test";
import assert from "node:assert/strict";
import {createHmac,randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import {parsePaymentConfig,assertCanCreate,parseCreate,parseOrderId,paise,readCashfreeCredentials,merchantFingerprint} from "../src/modules/payments/payment.validation.js";
import {createCashfreeProvider,verifyWebhook,validateOrder,validateAttempts,classifyOrder,orderPayload,validateRefund} from "../src/modules/payments/providers/cashfree.provider.js";
import {validateSettlement,processOrder,processRefund} from "../src/modules/payments/payment.processor.js";
import {paymentSummary} from "../src/modules/payments/payment.repository.js";
const id="ndm_"+randomUUID().replaceAll("-","");
const account={account_code:"ACCOUNT_A_TEST",environment:"test",provider_code:"CASHFREE",payment_account_id:"1"};
const secret={clientId:"sandbox-client-123",clientSecret:"sandbox-secret-456"};
const sources={PAYMENT_ACCOUNT_ACCOUNT_A_TEST:JSON.stringify({environment:"test",...secret})};
const env={NODE_ENV:"development",PAYMENT_MODE:"test",FRONTEND_URL:"http://localhost:5173"};
const config=parsePaymentConfig({},env);
const o={...account,order_id:id,user_id:"14",profile_id:"41",currency:"INR",amount_paise:"89900",plan_code:"THREE_MONTHS",plan_name:"Sangama Gold",
 status:"PENDING",methods:"upi,cc,dc",customer_phone:"+919000000000",return_url:"http://localhost:5173/payment-status?order_id="+id,
 provider_order_id:"101",expires_at:new Date(Date.now()+1800000),created_at:new Date(),attempt_count:1,merchant_fingerprint:merchantFingerprint(account,secret)};
const order={order_id:id,order_amount:899,order_currency:"INR",cf_order_id:"101",order_status:"PAID",customer_details:{customer_id:"ndm_14"}};
const raw={cf_payment_id:"555",order_id:id,payment_currency:"INR",payment_amount:899,payment_status:"SUCCESS",is_captured:true,payment_group:"upi",bank_reference:"900001"};
const v=()=>validateOrder(o,order);
const attempts=(arr=[raw])=>validateAttempts(o,arr);
const capture=(arr=[raw])=>classifyOrder(v(),attempts(arr),89900);
const r={refund_id:"ndr_"+randomUUID().replaceAll("-",""),operation_key:randomUUID(),amount_paise:89900};
const refund={order_id:id,refund_id:r.refund_id,cf_payment_id:"555",cf_refund_id:"77",refund_currency:"INR",refund_amount:899,refund_status:"SUCCESS",refund_arn:"1234"};
test("development selects sandbox only",()=>{assert.equal(config.mode,"test");assert.throws(()=>parsePaymentConfig({PAYMENT_LIVE_ENABLED:"true"},env));});
test("production refuses test keys and accidental live mode",()=>{assert.throws(()=>parsePaymentConfig({}, {...env,NODE_ENV:"production"}));assert.throws(()=>parsePaymentConfig({}, {...env,NODE_ENV:"production",PAYMENT_MODE:"live"}));});
test("live pilot is private until explicit release",()=>{
 const c=parsePaymentConfig({PAYMENT_LIVE_ENABLED:"true",PAYMENT_PUBLIC_API_ORIGIN:"https://api.example.test",PAYMENT_LIVE_PILOT_USER_ID:"14"},
 {NODE_ENV:"production",PAYMENT_MODE:"live",FRONTEND_URL:"https://pilot.example.test"});
 assert.doesNotThrow(()=>assertCanCreate(c,"14"));assert.throws(()=>assertCanCreate(c,"15"));
});
test("pause flag blocks creation without disabling reconciliation",()=>assert.throws(()=>assertCanCreate({...config,pauseNew:true},"14")));
test("plan code and UUID only; client price tampering denied",()=>{assert.equal(parseCreate({planCode:"ONE_YEAR"},randomUUID()).planCode,"ONE_YEAR");
 for(const b of [{planCode:"ONE_YEAR",amount:1},{planCode:"FREE"},{planCode:"ONE_YEAR",account:"B"},{planCode:"ONE_YEAR",status:"PAID"}])assert.throws(()=>parseCreate(b,randomUUID()));});
test("invalid IDs rejected",()=>{assert.equal(parseOrderId(id),id);assert.throws(()=>parseOrderId("../orders"));assert.throws(()=>parseCreate({planCode:"ONE_YEAR"},"key"));});
test("credentials scoped by account and environment",()=>{assert.deepEqual(readCashfreeCredentials(account,sources),secret);
 assert.throws(()=>readCashfreeCredentials({...account,environment:"live"},sources));assert.throws(()=>readCashfreeCredentials({...account,account_code:"NO"} ,sources));});
test("merchant fingerprint changes with App ID or environment",()=>{assert.notEqual(merchantFingerprint(account,secret),merchantFingerprint(account,{...secret,clientId:"another"}));assert.notEqual(merchantFingerprint(account,secret),merchantFingerprint({...account,environment:"live"},secret));});
test("exact INR to paise",()=>{assert.equal(paise("2999.99"),299999);assert.equal(paise(899),89900);for(const i of ["1.001",null,-1,"1e2",Infinity])assert.throws(()=>paise(i));});
test("order payload has server price and UPI/card methods only",()=>{const p=orderPayload(o);assert.equal(p.order_amount,899);assert.equal(p.order_meta.payment_methods,"upi,cc,dc");assert.equal(p.order_currency,"INR");assert.equal(p.customer_details.customer_id,"ndm_14");assert.equal(p.order_splits,undefined);});
test("gateway sandbox URL, header version, stable idempotency and no redirect",async()=>{
 const seen=[];const adapter=createCashfreeProvider({account,credentials:secret,timeoutMs:5000,fetchImpl:async(url,opts)=>{seen.push([url,opts]);return {ok:true,json:async()=>order};}});
 const key=randomUUID();await adapter.createOrder(o,key);await adapter.createOrder(o,key);
 assert.equal(seen[0][0],"https://sandbox.cashfree.com/pg/orders");assert.equal(seen[0][1].headers["x-idempotency-key"],key);
 assert.equal(seen[1][1].headers["x-idempotency-key"],key);assert.equal(seen[0][1].redirect,"error");
});
test("live endpoint separate and HTTP error safe",async()=>{
 const adapter=createCashfreeProvider({account:{...account,environment:"live"},credentials:secret,timeoutMs:5000,fetchImpl:async(url)=>{assert.equal(url,"https://api.cashfree.com/pg/orders/"+id);return {ok:false,status:429};}});
 await assert.rejects(()=>adapter.getOrder(id),e=>e.code==="GATEWAY_HTTP_429");
});
test("HMAC uses exact raw bytes; tampering, stale, wrong secret rejected",()=>{
 const raw=Buffer.from('{"amount":899.00}'),ts=String(Date.now());const signature=createHmac("sha256",secret.clientSecret).update(ts).update(raw).digest("base64");
 assert.equal(verifyWebhook(raw,ts,signature,secret.clientSecret),true);
 assert.equal(verifyWebhook(Buffer.from('{"amount":899}'),ts,signature,secret.clientSecret),false);
 assert.equal(verifyWebhook(raw,ts,signature,"different"),false);
 assert.equal(verifyWebhook(raw,ts,signature,secret.clientSecret,Number(ts)+25*3600000),false);
});
test("paid order must match amount, ID, currency and customer",()=>{
 assert.equal(v().status,"PAID");for(const bad of [{order_amount:1},{order_id:"other"},{order_currency:"USD"},{cf_order_id:"999"},{customer_details:{customer_id:"other"}}])assert.throws(()=>validateOrder(o,{...order,...bad}));
});
test("single verified capture activates",()=>assert.equal(capture(),"FULFILL"));
test("not captured, wrong amount, wrong method, multiple successes or pending attempts never activate",()=>{
 for(const arr of [[{...raw,is_captured:false}],[{...raw,payment_amount:1}],[{...raw,payment_group:"wallet"}],[raw,{...raw,cf_payment_id:"556"}],[raw,{...raw,cf_payment_id:"556",payment_status:"PENDING"}],[]])assert.equal(capture(arr),"REVIEW");
});
test("failed attempts are separate; paid order with one success and older failure activates",()=>assert.equal(capture([{...raw,cf_payment_id:"444",payment_status:"FAILED"},raw]),"FULFILL"));
test("failed attempt under active order is not terminal",()=>assert.equal(classifyOrder({...v(),status:"ACTIVE"},attempts([{...raw,payment_status:"FAILED"}]),89900),"PENDING"));
test("expired is terminal only with no pending or successful payment",()=>{
 assert.equal(classifyOrder({...v(),status:"EXPIRED"},[],89900),"EXPIRED");
 assert.equal(classifyOrder({...v(),status:"EXPIRED"},attempts([{...raw,payment_status:"PENDING"}]),89900),"PENDING");
 assert.equal(classifyOrder({...v(),status:"EXPIRED"},attempts(),89900),"REVIEW");
});
test("unknown and duplicate provider identifiers rejected",()=>{assert.throws(()=>attempts([raw,raw]));assert.throws(()=>attempts([{...raw,order_id:"other"}]));});
test("refund must match original order, payment, currency, amount and refund ID",()=>{
 assert.equal(validateRefund(o,r,refund,"555").status,"SUCCESS");
 for(const bad of [{refund_amount:1},{cf_payment_id:"556"},{refund_id:"fake"},{refund_currency:"USD"}])assert.throws(()=>validateRefund(o,r,{...refund,...bad},"555"));
 assert.equal(validateRefund(o,r,{...refund,refund_status:"PENDING"},"555").status,"PENDING");
});
test("settlement is independent and uses actual provider fee records",async()=>{
 const s={order_details:{order_id:id,order_amount:899,order_currency:"INR"},payment_details:{cf_payment_id:"555",payment_amount:899,payment_currency:"INR",charges_currency:"INR",pg_service_charge:17.53,pg_service_tax:3.15,settlement_amount:878.32},
 settlement_details:{cf_settlement_id:"99",settlement_currency:"INR",status:"SUCCESS",settlement_utr:"1234"}};
 const data=await validateSettlement(o,"555",s);assert.equal(data.net,87832);assert.equal(data.fee,1753);
 await assert.rejects(()=>validateSettlement(o,"556",s));
});
test("list receipt never exposes customer phone, merchant keys or session by default",()=>{
 const summary=paymentSummary({...o,payment_session_id:"secret_session",clientSecret:"private",subscription_id:null});
 assert.equal(summary.amountInr,899);assert.equal(summary.additionalCheckoutChargePaise,0);assert.equal(summary.paymentSessionId,undefined);assert.equal(summary.customer_phone,undefined);assert.equal(summary.clientSecret,undefined);
});
function fakeDb(){
 const calls=[];return {calls,query:async(s,args)=>{calls.push([s,args]);return {rowCount:1,rows:s.includes("fulfill_payment_order")?[{status:"PAID"}]:[]};}};
}
test("worker verifies remote then atomically persists capture and fulfills",async()=>{
 const db=fakeDb();await processOrder(db,o,config,()=>({adapter:{getOrder:async()=>order,getPayments:async()=>[raw],listRefunds:async()=>[]}}));
 assert(db.calls.some(([s])=>s==="BEGIN"));assert(db.calls.some(([s])=>s.includes("INSERT INTO")&&s.includes("payment_transactions")));
 assert(db.calls.some(([s])=>s.includes("fulfill_payment_order")));assert(db.calls.some(([s])=>s==="COMMIT"));
});
test("worker does not activate for failed or pending payments",async()=>{
 const db=fakeDb();await processOrder(db,o,config,()=>({adapter:{getOrder:async()=>({...order,order_status:"ACTIVE"}),getPayments:async()=>[{...raw,payment_status:"PENDING"}]}}));
 assert(!db.calls.some(([s])=>s.includes("fulfill_payment_order")));
});
test("worker blocks activation if dashboard already created refund",async()=>{
 const db=fakeDb();await processOrder(db,o,config,()=>({adapter:{getOrder:async()=>order,getPayments:async()=>[raw],listRefunds:async()=>[{refund_id:"external"}]}}));
 assert(!db.calls.some(([s])=>s.includes("fulfill_payment_order")));
});
test("refund processor reconciles existing successful refund without another POST",async()=>{
 const db=fakeDb();let calls=0;
 await processRefund(db,o,r,config,()=>({adapter:{getOrder:async()=>order,getPayments:async()=>[raw],listRefunds:async()=>[refund],createRefund:async()=>{calls++;}}}));
 assert.equal(calls,0);assert(db.calls.some(([s])=>s.includes("complete_payment_refund")));
});
test("refund disabled does not dispatch new request",async()=>{
 const {GatewayError}=await import("../src/modules/payments/providers/cashfree.provider.js");
 let calls=0;const db=fakeDb();
 await processRefund(db,o,r,config,()=>({adapter:{getOrder:async()=>order,getPayments:async()=>[raw],listRefunds:async()=>[],getRefund:async()=>{throw new GatewayError("NOT_FOUND",404);},createRefund:async()=>{calls++;}}}));
 assert.equal(calls,0);assert(!db.calls.some(([s])=>s.includes("complete_payment_refund")));
});
test("raw webhook precedes general JSON parser and payment route is authenticated",()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
 const app=read("../src/app.js"),routes=read("../src/modules/payments/payment.routes.js");
 assert(app.indexOf('app.use("/api/v1/payments/webhooks/cashfree"')<app.indexOf("app.use(express.json"));
 assert.match(routes,/router\.use\(requireAuth,requireMember\)/);
 assert(!/router\.(post|put|patch)\([^\n]*(refund|activate|settle)/i.test(routes));
});
test("migration preserves existing membership catalog and restricts app writes",()=>{
 const sql=readFileSync(new URL("../database/migrations/devanga/011_cashfree_payments.sql",import.meta.url),"utf8");
 assert(!/DROP\s+TABLE|TRUNCATE/i.test(sql));assert.match(sql,/lock_social_actor/);assert.match(sql,/payment_one_open_order/);
 assert.match(sql,/INSERT INTO namma_devanga_matrimony\.member_subscriptions/);assert.match(sql,/request_payment_refund[\s\S]*FROM PUBLIC,namma_devanga_app/);
});
test("HTTP database grants cannot execute activation or write capture records",()=>{
 const s=readFileSync(new URL("../database/migrations/devanga/011_cashfree_payments.sql",import.meta.url),"utf8");
 assert.match(s,/GRANT UPDATE\(next_check_at\)[^;]*TO namma_devanga_app/);
 assert.match(s,/GRANT EXECUTE ON FUNCTION namma_devanga_matrimony\.fulfill_payment_order\(text\),namma_devanga_matrimony\.complete_payment_refund\(text\) TO namma_devanga_payment_worker/);
 assert(!/GRANT[^;]*fulfill_payment_order[^;]*TO namma_devanga_app/.test(s));
 assert(!/GRANT SELECT,INSERT,UPDATE[^;]*payment_transactions[^;]*TO namma_devanga_app/.test(s));
});
test("live pilot helper is explicitly limited to private live, INR 10 and Basic authentication",()=>{
 const s=readFileSync(new URL("../scripts/test-payment-live-pilot.mjs",import.meta.url),"utf8");
 assert.match(s,/cfg\.publicLive\|\|cfg\.pauseNew\|\|cfg\.liveMaxPaise>1000/);
 assert.match(s,/login\.user\.userId!==cfg\.pilot/);assert.match(s,/CREATE LIVE ORDER/);
 assert.match(s,/timingSafeEqual/);assert.match(s,/127\.0\.0\.1/);
});
test("sandbox helper cannot run in live mode",()=>{
 const s=readFileSync(new URL("../scripts/test-payment-sandbox.mjs",import.meta.url),"utf8");
 assert.match(s,/env\.NODE_ENV!=="development"\|\|cfg\.mode!=="test"/);
 assert.match(s,/mode:"sandbox"/);assert(!s.includes('mode:"production"'));
});
test("ambiguous later payment listing cannot erase prior captured payment",async()=>{
 const db=fakeDb(),base=db.query;
 db.query=async(s,args)=>s.includes("AS successes")?{rows:[{successes:1,pending:0}]}:base(s,args);
 await processOrder(db,o,config,()=>({adapter:{getOrder:async()=>({...order,order_status:"EXPIRED"}),getPayments:async()=>[]}}));
 assert(db.calls.some(([s,a])=>s.includes("SET status=$2")&&a[1]==="REVIEW"));
 assert(!db.calls.some(([s,a])=>s.includes("SET status=$2")&&a[1]==="EXPIRED"));
});
test("non-boolean capture marker cannot establish capture",()=>assert.equal(capture([{...raw,is_captured:"false"}]),"REVIEW"));
