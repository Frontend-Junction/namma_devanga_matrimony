import {randomUUID} from "node:crypto";
import {AppError} from "../../utils/apiResponse.js";
import {schema as ns} from "./payment.constants.js";
import {readCashfreeCredentials,merchantFingerprint,unavailable,storedPaise} from "./payment.validation.js";
import {getViewer} from "../members/member.repository.js";
import {getPrimaryPaymentAccount} from "./paymentAccount.repository.js";
const selectPublic=`o.order_id,o.plan_code,o.plan_name,o.amount_paise,o.currency,o.status,o.methods,o.environment,
 o.subscription_id,o.created_at,o.expires_at,o.provider_order_id,
 CASE WHEN o.status='PENDING' AND o.expires_at>clock_timestamp() AND NOT EXISTS
 (SELECT 1 FROM ${ns}.payment_refunds f WHERE f.order_id=o.order_id)
 THEN o.payment_session_id END AS payment_session_id`;
const mapped={NS001:[401,"INVALID_SESSION","Sign in again to continue."],NS002:[403,"MEMBER_UNAVAILABLE","Member is unavailable."],
 NP001:[503,"PAYMENTS_UNAVAILABLE","Payments are unavailable."],NP002:[409,"PAYMENT_IN_PROGRESS","An unresolved order already exists. Check its status first."],
 NP003:[409,"ACTIVE_MEMBERSHIP","You already have an active membership."],NP004:[404,"PLAN_UNAVAILABLE","This plan is not purchasable."],
 NP005:[503,"PAYMENT_ACCOUNT_UNAVAILABLE","Payment configuration unavailable. Try again later."],
 "23505":[409,"PAYMENT_IN_PROGRESS","An order already exists. Check payment history."],"40P01":[409,"RETRY_OPERATION","Please retry."],"40001":[409,"RETRY_OPERATION","Please retry."]};
export function mapPaymentError(e){if(!Object.hasOwn(mapped,e?.code))return e;const [status,code,message]=mapped[e.code];return new AppError(message,status,code);}
export function paymentSummary(row,{session=false}={}){
 return {orderId:row.order_id,planCode:row.plan_code,planName:row.plan_name,amountPaise:storedPaise(row.amount_paise),
 amountInr:storedPaise(row.amount_paise)/100,currency:row.currency,additionalCheckoutChargePaise:0,status:row.status,
 environment:row.environment,paymentMethods:row.methods.split(","),subscriptionId:row.subscription_id==null?null:String(row.subscription_id),
 createdAt:row.created_at,expiresAt:row.expires_at,gatewayOrderId:row.provider_order_id??null,
 ...(session?{paymentSessionId:row.payment_session_id??null}:{}),
 isTestPayment:row.environment==="test"};
}
export async function viewer(db,auth,environment){
 const v=await getViewer(db,{userId:auth.userId,sessionId:auth.sessionId,environment});
 if(!v)throw new AppError("Sign in again to continue.",401,"INVALID_SESSION");
 return v;
}
const readMode=config=>config.environment==="production"?"live":"test";
export async function myOrder(db,v,config,id){
 const {rows:[row]}=await db.query(`SELECT ${selectPublic} FROM ${ns}.payment_orders o
 WHERE o.order_id=$1 AND o.profile_id=$2 AND o.environment=$3`,[id,v.profile_id,readMode(config)]);
 if(!row)throw new AppError("Payment order not found.",404,"PAYMENT_NOT_FOUND");
 const {rows:transactions}=await db.query(`SELECT provider_payment_id,amount_paise,currency,status,method,bank_reference,updated_at
 FROM ${ns}.payment_transactions WHERE order_id=$1 ORDER BY updated_at DESC LIMIT 100`,[id]);
 const {rows:[refund]}=await db.query(`SELECT refund_id,amount_paise,status,refund_arn,updated_at FROM ${ns}.payment_refunds WHERE order_id=$1`,[id]);
 return {...paymentSummary(row,{session:true}),transactions:transactions.map(t=>({transactionId:t.provider_payment_id,amountPaise:Number(t.amount_paise),
 currency:t.currency,status:t.status,paymentMethod:t.method,bankReference:t.bank_reference,updatedAt:t.updated_at})),
 refund:refund?{refundId:refund.refund_id,amountPaise:Number(refund.amount_paise),status:refund.status,bankReference:refund.refund_arn,updatedAt:refund.updated_at}:null};
}
export async function history(db,v,config,pageSize=20,before=null){
 const {rows}=await db.query(`SELECT ${selectPublic} FROM ${ns}.payment_orders o
 WHERE o.profile_id=$1 AND o.environment=$2 AND ($3::varchar IS NULL OR (o.created_at,o.order_id)<
 (SELECT created_at,order_id FROM ${ns}.payment_orders WHERE order_id=$3 AND profile_id=$1 AND environment=$2))
 ORDER BY o.created_at DESC,o.order_id DESC LIMIT $4`,[v.profile_id,readMode(config),before,pageSize+1]);
 return {orders:rows.slice(0,pageSize).map(r=>paymentSummary(r)),nextCursor:rows.length>pageSize?rows[pageSize-1].order_id:null};
}
export async function settings(db,config){
 if(config.mode==="disabled"||config.pauseNew)return {purchaseAvailable:false,upi:false,cards:false,environment:config.mode};
 try{
  const account=await getPrimaryPaymentAccount(db,config.mode);
  readCashfreeCredentials(account);
  const {rows:[r]}=await db.query(`SELECT upi_enabled,cards_enabled FROM ${ns}.payment_method_settings WHERE environment=$1`,[config.mode]);
  return {purchaseAvailable:!!(r?.upi_enabled||r?.cards_enabled),upi:!!r?.upi_enabled,cards:!!r?.cards_enabled,environment:config.mode};
 }catch(e){if(e instanceof AppError)return {purchaseAvailable:false,upi:false,cards:false,environment:config.mode};throw e;}
}
export async function reserve(db,auth,v,config,input){
 // Return already-reserved order for retries even after account selection changes.
 const {rows:[existing]}=await db.query(`SELECT order_id,plan_code FROM ${ns}.payment_orders WHERE profile_id=$1 AND environment=$2 AND request_key=$3`,
 [v.profile_id,config.mode,input.key]);
 if(existing){if(existing.plan_code!==input.planCode)throw new AppError("Idempotency key reused for another plan.",409,"PAYMENT_IN_PROGRESS");return existing.order_id;}
 const account=await getPrimaryPaymentAccount(db,config.mode);
 const cred=readCashfreeCredentials(account);
 const id="ndm_"+randomUUID().replaceAll("-","");
 const returnUrl=new URL("/payment-status",config.frontendUrl);returnUrl.searchParams.set("order_id",id);
 const notify=config.publicApiOrigin?config.publicApiOrigin+"/api/v1/payments/webhooks/cashfree/"+account.account_code:null;
 try{
 const {rows:[r]}=await db.query(`SELECT ${ns}.reserve_payment_order($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) AS id`,
 [auth.userId,auth.sessionId,config.environment,config.mode,input.planCode,input.key,id,account.payment_account_id,
 merchantFingerprint(account,cred),returnUrl.href,notify,config.expiryMinutes,config.mode==="live"?config.liveMaxPaise:1000000000]);
 return r.id;
 }catch(e){throw mapPaymentError(e);}
}
export async function accountByCode(db,code,mode){
 const {rows:[r]}=await db.query(`SELECT payment_account_id,account_code,provider_code,environment,merchant_reference
 FROM ${ns}.payment_gateway_accounts WHERE account_code=$1 AND environment=$2 AND provider_code='CASHFREE'`,[code,mode]);
 return r??null; // old disabled accounts remain usable for reconciliation, not new orders
}
