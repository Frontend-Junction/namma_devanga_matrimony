import {schema as ns} from "./payment.constants.js";
import {storedPaise,paise,safeReference} from "./payment.validation.js";
import {validateOrder,validateAttempts,classifyOrder,validateRefund,GatewayError,notFound} from "./providers/cashfree.provider.js";
import {providerFor} from "./payment.factory.js";
import {sendPaymentFailedEmail} from "../../services/notification.service.js";
const q=(db,s,args=[])=>db.query(s,args);
const uuidFromOrder=id=>{const h=id.slice(4);return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join("-");};
const safeIssue=e=>typeof e?.code==="string"&&/^[A-Z0-9_]{1,60}$/.test(e.code)?e.code:"PAYMENT_PROCESSING_ERROR";
export async function tx(db,fn){
 await q(db,"BEGIN");
 try{const out=await fn();await q(db,"COMMIT");return out;}
 catch(e){await q(db,"ROLLBACK");throw e;}
}
async function reschedule(db,id,seconds,issue=null){
 await q(db,`UPDATE ${ns}.payment_orders SET next_check_at=clock_timestamp()+$2::int*interval '1 second',
 last_issue=$3,updated_at=clock_timestamp() WHERE order_id=$1`,[id,seconds,issue]);
}
async function recordAttempts(db,o,attempts){
 for(const p of attempts){
  const r=await q(db,`INSERT INTO ${ns}.payment_transactions AS t(order_id,payment_account_id,provider_payment_id,amount_paise,currency,status,captured,method,bank_reference)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
  ON CONFLICT(payment_account_id,provider_payment_id) DO UPDATE SET
  status=CASE WHEN t.status='SUCCESS' THEN t.status ELSE EXCLUDED.status END,
  captured=t.captured OR EXCLUDED.captured,method=COALESCE(t.method,EXCLUDED.method),
  bank_reference=COALESCE(EXCLUDED.bank_reference,t.bank_reference),updated_at=clock_timestamp()
  WHERE t.order_id=EXCLUDED.order_id AND t.amount_paise=EXCLUDED.amount_paise AND t.currency=EXCLUDED.currency`,
  [o.order_id,o.payment_account_id,p.id,p.amount,p.currency,p.status,p.captured,p.method,p.bankReference]);
  if(r.rowCount!==1)throw new GatewayError("PAYMENT_ID_CONFLICT");
 }
}
async function updateStatus(db,o,status,remote=null,issue=null,delay=30){
 // PAID -> REVIEW is allowed when a conflicting capture/refund requires support.
 // Never overwrite REFUNDED or resurrect an expired QR from provider ACTIVE.
 const {rowCount}=await q(db,`UPDATE ${ns}.payment_orders SET status=$2,provider_order_id=COALESCE($3,provider_order_id),
 payment_session_id=CASE WHEN $2='PENDING' AND expires_at>clock_timestamp() THEN COALESCE($4,payment_session_id) ELSE NULL END,
 next_check_at=clock_timestamp()+$5::int*interval '1 second',last_issue=$6,updated_at=clock_timestamp()
 WHERE order_id=$1 AND status<>'REFUNDED'`,[o.order_id,status,remote?.id??null,remote?.session??null,delay,issue]);
 return rowCount;
}
async function getOrCreate(db,o,adapter){
 // Persist attempt marker before network I/O. Crash/timeout retry uses the same
 // gateway order id and idempotency UUID. No cross-account failover.
 if(!o.provider_order_id&&o.status==="QUEUED"){
  if(Number(o.attempt_count)>0){
   try{return await adapter.getOrder(o.order_id);}catch(e){if(!notFound(e))throw e;}
  }
  if(Date.now()>=new Date(o.expires_at).getTime()-60000){
   // No paid session could have been exposed if no remote order was stored.
   // Still keep ambiguous timeout/no-order cases for operator review.
   if(Number(o.attempt_count)===0){
    await updateStatus(db,o,"EXPIRED",null,"LOCAL_ORDER_EXPIRED",86400);return null;
   }
   await updateStatus(db,o,"REVIEW",null,"VERIFY_NO_REMOTE_ORDER",3600);return null;
  }
  await q(db,`UPDATE ${ns}.payment_orders SET attempt_count=attempt_count+1 WHERE order_id=$1`,[o.order_id]);
  return adapter.createOrder(o,uuidFromOrder(o.order_id));
 }
 return adapter.getOrder(o.order_id);
}
export async function validateSettlement(o,expectedPaymentId,remote){
 const a=remote?.order_details,p=remote?.payment_details,s=remote?.settlement_details;
 if(!a||!p||!s||a.order_id!==o.order_id||a.order_currency!=="INR"||paise(a.order_amount)!==storedPaise(o.amount_paise)||
 p.payment_currency!=="INR"||p.charges_currency!=="INR"||s.settlement_currency!=="INR"||
 safeReference(p.cf_payment_id)!==expectedPaymentId||paise(p.payment_amount)!==storedPaise(o.amount_paise))
 throw new GatewayError("SETTLEMENT_MISMATCH");
 const id=safeReference(s.cf_settlement_id);if(!id||typeof s.status!=="string"||!/^[A-Z_]{1,40}$/.test(s.status))throw new GatewayError("SETTLEMENT_MISMATCH");
 return {id,status:s.status,utr:safeReference(s.settlement_utr),gross:paise(p.payment_amount),fee:p.pg_service_charge==null?null:paise(p.pg_service_charge),
 tax:p.pg_service_tax==null?null:paise(p.pg_service_tax),net:p.settlement_amount==null?null:paise(p.settlement_amount)};
}
async function checkSettlement(db,o,adapter,paymentId){
 if(o.environment==="test")return; // sandbox has no actual bank settlement
 try{
  const remote=await adapter.getSettlement(o.order_id),s=await validateSettlement(o,paymentId,remote);
  await q(db,`INSERT INTO ${ns}.payment_settlements AS t(order_id,provider_payment_id,settlement_id,settlement_utr,status,gross_paise,fee_paise,fee_tax_paise,net_paise)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
  ON CONFLICT(order_id,provider_payment_id,settlement_id) DO UPDATE SET settlement_utr=EXCLUDED.settlement_utr,status=EXCLUDED.status,
  gross_paise=EXCLUDED.gross_paise,fee_paise=EXCLUDED.fee_paise,fee_tax_paise=EXCLUDED.fee_tax_paise,net_paise=EXCLUDED.net_paise,updated_at=clock_timestamp()`,
  [o.order_id,paymentId,s.id,s.utr,s.status,s.gross,s.fee,s.tax,s.net]);
 }catch(e){if(!notFound(e)){await reschedule(db,o.order_id,3600,safeIssue(e));console.error("Settlement needs reconciliation:",o.order_id,safeIssue(e));}}
}
export async function processOrder(db,o,config,makeProvider=providerFor){
 const {adapter}=makeProvider(o,config,o);
 // Do not recreate or expose a checkout if live amount cap was subsequently lowered.
 if(!o.provider_order_id&&o.status==="QUEUED"&&config.mode==="live"&&storedPaise(o.amount_paise)>config.liveMaxPaise){
  await updateStatus(db,o,"REVIEW",null,"LIVE_AMOUNT_CAP",3600);return;
 }
 const raw=await getOrCreate(db,o,adapter);if(raw===null)return;
 const remote=validateOrder(o,raw);
 // When order creation succeeds, store the checkout session before first payment poll.
 if(o.status==="QUEUED"&&remote.status==="ACTIVE"&&!o.provider_order_id){
  if(!remote.session){await updateStatus(db,o,"REVIEW",remote,"MISSING_CHECKOUT_SESSION",3600);return;}
  await updateStatus(db,o,"PENDING",remote,null,config.verifySeconds);
  return;
 }
 const attempts=validateAttempts(o,await adapter.getPayments(o.order_id));
 let decision=classifyOrder(remote,attempts,storedPaise(o.amount_paise));
 const successful=attempts.filter(p=>p.status==="SUCCESS");
 // Verify refunds before activation, including dashboard-initiated refunds.
 // If an external refund or chargeback is discovered, no second refund is sent.
 let external=false;
 if(successful.length){
  const refunds=await adapter.listRefunds(o.order_id);
  if(!Array.isArray(refunds))throw new GatewayError("INVALID_REFUND_LIST");
  const {rows:[own]}=await q(db,`SELECT refund_id FROM ${ns}.payment_refunds WHERE order_id=$1`,[o.order_id]);
  external=refunds.some(r=>r.refund_id!==own?.refund_id);
  if(external)decision="REVIEW";
 }
 let fulfill=false;
 await tx(db,async()=>{
  // No external network calls while the DB transaction is held.
  // The function locks profile then order. Do not take an order lock before it.
  await recordAttempts(db,o,attempts);
  // A truncated/inconsistent later provider list cannot erase a previously
  // recorded capture or pending authorization. Never close it as unpaid.
  const {rows:[prior]}=await q(db,`SELECT count(*) FILTER(WHERE status='SUCCESS')::int AS successes,
    count(*) FILTER(WHERE status='PENDING')::int AS pending FROM ${ns}.payment_transactions WHERE order_id=$1`,[o.order_id]);
  if((Number(prior?.successes??0)>successful.length)||
      (decision==="EXPIRED"&&Number(prior?.pending??0)>0))decision="REVIEW";
  if(decision==="FULFILL"){
   const {rows:[r]}=await q(db,`SELECT ${ns}.fulfill_payment_order($1) AS status`,[o.order_id]);
   fulfill=r.status==="PAID";
   if(fulfill)await updateStatus(db,o,"PAID",remote,null,3600);
   else await updateStatus(db,o,r.status==="REFUNDED"?"REFUNDED":"REVIEW",remote,"FULFILMENT_REVIEW",3600);
  }else{
   const status=decision==="REVIEW"||o.subscription_id!=null?"REVIEW":
    decision==="EXPIRED"?"EXPIRED":o.status==="EXPIRED"||o.status==="REVIEW"?"REVIEW":"PENDING";
   const issue=external?"EXTERNAL_REFUND_REVIEW":status==="REVIEW"?"PAYMENT_REQUIRES_REVIEW":null;
   const delay=status==="EXPIRED"?86400:status==="REVIEW"?3600:config.verifySeconds;
   await updateStatus(db,o,status,remote,issue,delay);
   if(status==="EXPIRED"&&attempts.some(a=>a.status==="FAILED")&&!successful.length){
    const {rows:[u]}=await q(db,`SELECT email FROM ${ns}.users WHERE user_id=$1`,[o.user_id]);
    if(u)await sendPaymentFailedEmail(db,u.email,o.order_id);
   }
  }
 });
 // Expired no-charge orders are checked for a week; then wait for a verified
 // webhook or operator requeue. Paid records are periodically checked for refunds/settlement.
 if(!fulfill&&decision==="EXPIRED"&&Date.now()-new Date(o.expires_at).getTime()>7*86400000)
  await q(db,`UPDATE ${ns}.payment_orders SET next_check_at='infinity'::timestamptz WHERE order_id=$1 AND status='EXPIRED'`,[o.order_id]);
 if(fulfill){
  await checkSettlement(db,o,adapter,successful[0].id);
  // Lower-frequency polling after the initial settlement window; webhook can wake it.
  if(Date.now()-new Date(o.created_at).getTime()>14*86400000)await reschedule(db,o.order_id,86400);
 }
}
export async function processRefund(db,o,r,config,makeProvider=providerFor){
 const {adapter}=makeProvider(o,config,o);
 // Full original-method refund only; operator decides. Check actual capture and
 // all externally-created refunds BEFORE any new refund submission.
 const verified=validateOrder(o,await adapter.getOrder(o.order_id));
 const attempts=validateAttempts(o,await adapter.getPayments(o.order_id));
 const paid=attempts.filter(p=>p.status==="SUCCESS");
 if(verified.status!=="PAID"||paid.length!==1||!paid[0].captured||paid[0].amount!==storedPaise(r.amount_paise)||attempts.some(p=>p.status==="PENDING"))
  throw new GatewayError("REFUND_CAPTURE_REVIEW");
 const existing=await adapter.listRefunds(o.order_id);
 if(!Array.isArray(existing)||existing.some(x=>x.refund_id!==r.refund_id))throw new GatewayError("EXTERNAL_REFUND_REVIEW");
 let remote=existing.find(x=>x.refund_id===r.refund_id);
 if(!remote){
  try{remote=await adapter.getRefund(o.order_id,r.refund_id);}catch(e){if(!notFound(e))throw e;}
 }
 if(!remote){
  if(!config.refundEnabled){await q(db,`UPDATE ${ns}.payment_refunds SET next_check_at=clock_timestamp()+interval '1 hour' WHERE order_id=$1`,[o.order_id]);return;}
  // Immutable, DBA-generated refund ID and operation key; retry never creates a
  // different refund. If a previously observed refund disappears, stop.
  if(r.provider_refund_id)throw new GatewayError("REFUND_DISAPPEARED");
  remote=await adapter.createRefund(o,r);
 }
 const result=validateRefund(o,r,remote,paid[0].id);
 if(r.provider_refund_id&&r.provider_refund_id!==result.id)throw new GatewayError("REFUND_ID_MISMATCH");
 await tx(db,async()=>{
  await q(db,`UPDATE ${ns}.payment_refunds SET status=$2,provider_refund_id=$3,refund_arn=$4,
  updated_at=clock_timestamp(),next_check_at=clock_timestamp()+interval '5 minutes' WHERE order_id=$1`,
  [o.order_id,result.status,result.id,result.arn]);
  if(result.status==="SUCCESS")await q(db,`SELECT ${ns}.complete_payment_refund($1)`,[o.order_id]);
 });
}
export async function runOne(db,config,makeProvider=providerFor){
 // Select refund work first. One worker lock per payment environment ensures
 // only one processor acts against this DB, including multiple node processes.
 const {rows:[o]}=await q(db,`SELECT o.*,a.account_code,a.provider_code,a.merchant_reference,
 r.refund_id,r.operation_key,r.amount_paise AS refund_amount_paise,r.provider_refund_id,r.status AS refund_status
 FROM ${ns}.payment_refunds r JOIN ${ns}.payment_orders o USING(order_id)
 JOIN ${ns}.payment_gateway_accounts a USING(payment_account_id)
 WHERE o.environment=$1 AND r.status IN ('REQUESTED','PENDING') AND r.next_check_at<=clock_timestamp()
 ORDER BY r.next_check_at LIMIT 1`,[config.mode]);
 if(o){
  try{await processRefund(db,o,{refund_id:o.refund_id,operation_key:o.operation_key,amount_paise:o.refund_amount_paise,provider_refund_id:o.provider_refund_id},config,makeProvider);}
  catch(e){const issue=safeIssue(e);console.error("Refund needs reconciliation:",o.order_id,issue);
   await q(db,`UPDATE ${ns}.payment_refunds SET next_check_at=clock_timestamp()+interval '10 minutes' WHERE order_id=$1`,[o.order_id]);
   await q(db,`UPDATE ${ns}.payment_orders SET last_issue=$2 WHERE order_id=$1`,[o.order_id,issue]);}
  return true;
 }
 const {rows:[order]}=await q(db,`SELECT o.*,a.account_code,a.provider_code,a.merchant_reference
 FROM ${ns}.payment_orders o JOIN ${ns}.payment_gateway_accounts a USING(payment_account_id)
 WHERE o.environment=$1 AND o.status IN ('QUEUED','PENDING','REVIEW','PAID','EXPIRED') AND o.next_check_at<=clock_timestamp()
 ORDER BY o.next_check_at LIMIT 1`,[config.mode]);
 if(!order)return false;
 try{
  if(!order.provider_order_id&&order.status==="EXPIRED"&&Number(order.attempt_count)===0){
   await q(db,`UPDATE ${ns}.payment_orders SET next_check_at='infinity'::timestamptz WHERE order_id=$1`,[order.order_id]);return true;
  }
  await processOrder(db,order,config,makeProvider);
 }catch(e){
  const issue=safeIssue(e);const conflict=["ORDER_MISMATCH","CUSTOMER_MISMATCH","PAYMENT_MISMATCH","PAYMENT_ID_CONFLICT","UNKNOWN_ORDER_STATUS"].includes(issue);
  console.error("Payment reconciliation retry:",order.order_id,issue);
  if(conflict)await updateStatus(db,order,"REVIEW",null,issue,3600);
  else await reschedule(db,order.order_id,e.status===429?300:60,issue);
 }
 return true;
}
