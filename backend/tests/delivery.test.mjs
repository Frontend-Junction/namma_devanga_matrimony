import test from "node:test";
import assert from "node:assert/strict";
import { sendGetClickMediaOtp } from "../src/services/sms/getClickMedia.provider.js";
import { reserveDeliverySlot, withDeliveryQuota } from "../src/services/deliveryQuota.service.js";
import { queueNotification, getNotificationTemplate } from "../src/services/notification.service.js";
import { getPrimaryPaymentAccount, readPaymentAccountCredentials } from "../src/modules/payments/paymentAccount.repository.js";
const config = {
  GCM_ALLOW_PAID_SEND:true, GCM_CONTRACT_CONFIRMED:true, GCM_API_VARIANT:"otp_guide", GCM_API_KEY:"test-key",
  GCM_SENDER_ID:"ABCDEF", GCM_TEMPLATE_ID:"123456789", GCM_MESSAGE_TEMPLATE:"Your OTP is {{OTP}}. Valid for 5 minutes.",
  GCM_ROUTE_VALUE:"transactional", GCM_RESPONSE_ID_FIELD:"messageId", GCM_RESPONSE_STATUS_FIELD:"status",
  GCM_ACCEPTED_STATUSES:"queued,accepted,sent,delivered",
  EMAIL_DAILY_LIMIT:280, EMAIL_OTP_DAILY_LIMIT:200, EMAIL_NOTIFICATION_DAILY_LIMIT:60, SMS_DAILY_LIMIT:50,
};
const challenge={destination:"+919123456789",otp:"012345"};
const capture=()=>{const calls=[];return {calls,fetch:async (...args)=>{calls.push(args);return {ok:true,json:async()=>({messageId:"mock-1",status:"queued"})};}};};

test("Get Click Media OTP-guide format and leading zero",async()=>{
  const c=capture(); await sendGetClickMediaOtp(config,challenge,c.fetch);
  const [[url,req]]=c.calls;
  assert.equal(url,"https://api.getclickmedia.com/sms/send");
  assert.equal(req.headers["x-api-key"],"test-key"); assert.equal(req.redirect,"error");
  const body=JSON.parse(req.body); assert.equal(body.to,"919123456789"); assert.equal(body.type,"transactional");
  assert.match(body.message,/012345/);
});
test("Get Click Media bulk v1 format",async()=>{
  const c=capture(); await sendGetClickMediaOtp({...config,GCM_API_VARIANT:"bulk_v1"},challenge,c.fetch);
  const [[url,req]]=c.calls; assert.equal(url,"https://api.getclickmedia.com/v1/sms/send");
  assert.equal(req.headers.Authorization,"Bearer test-key");
  assert.equal(JSON.parse(req.body).to,"+919123456789");assert.equal(JSON.parse(req.body).route,"transactional");
});
test("No request when paid-send confirmation absent or endpoint is unsafe",async()=>{
  const c=capture();
  await assert.rejects(sendGetClickMediaOtp({...config,GCM_ALLOW_PAID_SEND:false},challenge,c.fetch));
  await assert.rejects(sendGetClickMediaOtp({...config,GCM_CONTRACT_CONFIRMED:false},challenge,c.fetch));
  await assert.rejects(sendGetClickMediaOtp({...config,GCM_API_URL:"https://getclickmedia.com.attacker.test/send"},challenge,c.fetch));
  assert.equal(c.calls.length,0);
});
test("HTTP rejection, error response, or absent ID is not accepted",async()=>{
  await assert.rejects(sendGetClickMediaOtp(config,challenge,async()=>({ok:false})));
  for(const response of [{messageId:"x",status:"failed"},{status:"queued"},{messageId:"x"}]){
    await assert.rejects(sendGetClickMediaOtp(config,challenge,async()=>({ok:true,json:async()=>response})));
  }
});
function quotaFixture(total,categoryTotal){
  const calls=[];
  const query=async(sql,params)=>{calls.push({sql,params});if(sql.includes("SELECT count"))return {rows:[{total,category_total:categoryTotal}]};
    if(sql.includes("INSERT INTO"))return {rows:[{attempt_id:1}]}; return {rows:[]};};
  return {calls,pool:{query,connect:async()=>({query,release(){}})}};
}
test("quota reservation commits before provider call, updates accepted",async()=>{
  const q=quotaFixture(10,3);
  const result=await withDeliveryQuota(q.pool,config,"email","SECURITY",async()=>{
    assert.equal(q.calls.at(-1).sql,"COMMIT");return {mode:"SMTP"};
  });
  assert.equal(result.mode,"SMTP");assert.deepEqual(q.calls.at(-1).params,[1,"ACCEPTED"]);
});
test("quota rejection prevents a provider call",async()=>{
  for(const [channel,category,total,categoryCount] of [["email","NOTIFICATION",60,60],["email","SECURITY",280,40],["sms","SECURITY",50,50]]){
    const q=quotaFixture(total,categoryCount);
    await assert.rejects(withDeliveryQuota(q.pool,config,channel,category,async()=>{assert.fail("provider should not run");}),{code:"DELIVERY_QUOTA_EXHAUSTED"});
    assert.equal(q.calls.at(-1).sql,"ROLLBACK");
  }
});
test("failed provider retains reserved attempt and records failure",async()=>{
  const q=quotaFixture(0,0);
  await assert.rejects(withDeliveryQuota(q.pool,config,"sms","SECURITY",async()=>{throw new Error("failure");}));
  assert.deepEqual(q.calls.at(-1).params,[1,"FAILED"]);
});
test("notification queue normalizes recipients and dedupes using database conflict",async()=>{
  const calls=[];const client={query:async(sql,params)=>{calls.push({sql,params});return {rows:calls.length===1?[{notification_id:1}]:[]};}};
  const input={to:"Member@Example.test",eventType:"INTEREST_RECEIVED",eventId:"interest:1"};
  assert.equal((await queueNotification(client,input)).queued,true);
  assert.equal((await queueNotification(client,input)).queued,false);
  assert.deepEqual(calls[0].params,["member@example.test","INTEREST_RECEIVED","interest:1"]);
  assert.match(calls[0].sql,/ON CONFLICT DO NOTHING/);
  assert.throws(()=>getNotificationTemplate("UNSUPPORTED"));
});
test("primary payment account lookup is environment-scoped and fail-closed",async()=>{
  const account={payment_account_id:"1",account_code:"ACCOUNT_A_TEST",provider_code:"GATEWAY",environment:"test"};
  const db={query:async(sql,params)=>{assert.deepEqual(params,["test"]);assert.match(sql,/is_enabled AND is_primary/);return {rows:[account]};}};
  assert.equal(await getPrimaryPaymentAccount(db,"test"),account);
  await assert.rejects(getPrimaryPaymentAccount(db,"disabled"),{code:"PAYMENTS_DISABLED"});
  await assert.rejects(getPrimaryPaymentAccount({query:async()=>({rows:[]})},"live"),{code:"PAYMENT_ACCOUNT_UNAVAILABLE"});
  assert.deepEqual(readPaymentAccountCredentials(account,{PAYMENT_ACCOUNT_ACCOUNT_A_TEST:'{"secret":"mock"}'}),{secret:"mock"});
  assert.throws(()=>readPaymentAccountCredentials(account,{}),{code:"PAYMENT_ACCOUNT_UNAVAILABLE"});
});
