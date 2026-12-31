import {planSummary,contactUsage} from "../membership/membership.repository.js";
import {paymentSummary} from "../payments/payment.repository.js";
import {getViewer} from "../members/member.repository.js";
export {getViewer};
const ns="namma_devanga_matrimony";
const adminArgs=a=>[a.userId,a.sessionId,a.environment,a.mfaRequired];
export const paymentEnvironment=environment=>environment==="production"?"live":"test";
function paged(rows,limit,map,cursor){
 const items=rows.slice(0,limit);
 return {items:items.map(map),nextCursor:rows.length>limit?cursor(items.at(-1)):null};
}
const planColumns="plan_id,plan_code,display_name,description,kind,price_paise,currency,validity_type,duration_months,contact_limit,relationship_manager,badge_text,is_published,sort_order,catalog_version,updated_at";
export function managedPlan(r){return {...planSummary(r),badgeText:r.badge_text,isPublished:r.is_published,sortOrder:r.sort_order,
 catalogVersion:String(r.catalog_version),updatedAt:r.updated_at};}
export async function plans(db){
 const {rows}=await db.query(`SELECT ${planColumns} FROM ${ns}.membership_plans
 WHERE kind='PAID' AND plan_code IN ('THREE_MONTHS','SIX_MONTHS','ONE_YEAR','UNTIL_MARRIED') ORDER BY sort_order,plan_id`);
 return rows.map(managedPlan);
}
export async function updatePlan(db,a,p){
 await db.query(`SELECT ${ns}.update_managed_plan($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
  [...adminArgs(a),p.planCode,p.expectedVersion,p.displayName,p.pricePaise,p.validityType,p.durationMonths,p.contactLimit,
    p.relationshipManager,JSON.stringify(p.description),p.badgeText,p.isPublished,p.sortOrder]);
 const {rows:[r]}=await db.query(`SELECT ${planColumns} FROM ${ns}.membership_plans WHERE plan_code=$1`,[p.planCode]);
 return managedPlan(r);
}
export async function dashboard(db,environment){
 const mode=paymentEnvironment(environment);
 // Live profile counts are transactionally maintained by migration 016.
 // Membership/payment figures retain the separately dated operations snapshot.
 const {rows:[r]}=await db.query(`SELECT s.calculated_at,s.metrics,
  jsonb_build_object('total',p.total,'pending',p.pending,'approved',p.approved,'rejected',p.rejected) AS profiles
  FROM ${ns}.admin_profile_totals p LEFT JOIN ${ns}.operations_dashboard_snapshots s ON s.payment_environment=$1`,[mode]);
 return {paymentEnvironment:mode,calculatedAt:r?.calculated_at??null,
  metrics:{...(r?.metrics??{}),profiles:r?.profiles??null}};
}
export async function refreshDashboard(db,environment){
 const {rows:[r]}=await db.query(`SELECT ${ns}.refresh_operations_dashboard($1) AS refreshed`,[paymentEnvironment(environment)]);
 return {refreshed:r?.refreshed===true};
}
const active="s.status='ACTIVE' AND s.starts_at<=CURRENT_TIMESTAMP AND (s.ends_at IS NULL OR s.ends_at>CURRENT_TIMESTAMP)";
const subColumns=`s.subscription_id::text,s.plan_code_snapshot,s.plan_name_snapshot,s.status,
 s.validity_type_snapshot,s.contact_limit_snapshot,s.starts_at,s.ends_at,s.cancelled_at,s.price_paise_snapshot,
 CASE WHEN s.status='CANCELLED' THEN 'CANCELLED' WHEN s.status='EXPIRED' OR s.ends_at<=CURRENT_TIMESTAMP THEN 'EXPIRED'
 WHEN s.starts_at>CURRENT_TIMESTAMP THEN 'SCHEDULED' ELSE 'ACTIVE' END AS effective_status`;
function subSummary(r){return {subscriptionId:r.subscription_id,matrimonyId:r.matrimony_id,
 planCode:r.plan_code_snapshot,planName:r.plan_name_snapshot,storedStatus:r.status,status:r.effective_status,
 validityType:r.validity_type_snapshot,startsAt:r.starts_at,endsAt:r.ends_at,cancelledAt:r.cancelled_at,
 amountPaise:Number(r.price_paise_snapshot),amountInr:Number(r.price_paise_snapshot)/100,
 contactUsage:contactUsage(r.contact_limit_snapshot,r.contacts_used)};}
export async function subscriptions(db,{limit,before,status,matrimonyId}){
 const args=[],clauses=[];
 const add=(expr,val)=>{args.push(val);clauses.push(expr.replace("?", "$"+args.length));};
 if(before)add("s.subscription_id<?",before);
 if(status){
  const effective={
   ACTIVE:active,
   EXPIRED:"(s.status='EXPIRED' OR (s.status='ACTIVE' AND s.ends_at<=CURRENT_TIMESTAMP))",
   CANCELLED:"s.status='CANCELLED'",
   SCHEDULED:"s.status='ACTIVE' AND s.starts_at>CURRENT_TIMESTAMP AND (s.ends_at IS NULL OR s.ends_at>CURRENT_TIMESTAMP)"
  };
  clauses.push("("+effective[status]+")");
 }
 if(matrimonyId)add("p.matrimony_id=?",matrimonyId);
 args.push(limit+1);
 const {rows}=await db.query(`SELECT ${subColumns},p.matrimony_id,
 (SELECT count(*) FROM ${ns}.member_contact_unlocks c WHERE c.subscription_id=s.subscription_id) AS contacts_used
 FROM ${ns}.member_subscriptions s JOIN ${ns}.member_profiles p USING(profile_id)
 ${clauses.length?"WHERE "+clauses.join(" AND "):""}
 ORDER BY s.subscription_id DESC LIMIT $${args.length}`,args);
 return paged(rows,limit,subSummary,r=>r.subscription_id);
}
export function closureSummary(r){return {requestId:String(r.request_id),subscriptionId:String(r.subscription_id),matrimonyId:r.matrimony_id??undefined,
 reason:r.reason_code,status:r.status,createdAt:r.created_at,reviewedAt:r.reviewed_at,reviewNote:r.review_note};}
export async function listClosures(db,{limit,before,status}){
 const args=[],conditions=[];
 if(before){args.push(before);conditions.push("r.request_id<$"+args.length);}
 if(status){args.push(status);conditions.push("r.status=$"+args.length);}
 args.push(limit+1);
 const {rows}=await db.query(`SELECT r.request_id::text,r.subscription_id::text,r.reason_code,r.status,r.created_at,r.reviewed_at,r.review_note,p.matrimony_id
 FROM ${ns}.membership_closure_requests r JOIN ${ns}.member_subscriptions s USING(subscription_id)
 JOIN ${ns}.member_profiles p USING(profile_id) ${conditions.length?"WHERE "+conditions.join(" AND "):""}
 ORDER BY r.request_id DESC LIMIT $${args.length}`,args);
 return paged(rows,limit,closureSummary,r=>String(r.request_id));
}
export async function reviewClosure(db,a,requestId,input){
 const {rows:[r]}=await db.query(`SELECT ${ns}.review_membership_closure($1,$2,$3,$4,$5,$6,$7) AS status`,[...adminArgs(a),requestId,input.decision,input.note]);
 return {requestId,status:r.status,automaticRefund:false};
}
export async function requestClosure(db,a,input){
 const {rows:[r]}=await db.query(`SELECT ${ns}.request_membership_closure($1,$2,$3,$4) AS request_id`,[a.userId,a.sessionId,a.environment,input.reason]);
 return {requestId:String(r.request_id),status:"PENDING",automaticRefund:false};
}
export async function memberLifecycle(db,viewer){
 const {rows:[r]}=await db.query(`SELECT s.subscription_id::text,s.validity_type_snapshot FROM ${ns}.member_subscriptions s
 WHERE s.profile_id=$1 AND ${active} LIMIT 1`,[viewer.profile_id]);
 const {rows}=await db.query(`SELECT r.request_id::text,r.subscription_id::text,r.reason_code,r.status,r.created_at,r.reviewed_at,r.review_note
 FROM ${ns}.membership_closure_requests r JOIN ${ns}.member_subscriptions s USING(subscription_id)
 WHERE s.profile_id=$1 ORDER BY r.request_id DESC LIMIT 20`,[viewer.profile_id]);
 const pending=r&&rows.some(x=>String(x.subscription_id)===String(r.subscription_id)&&x.status==="PENDING");
 return {subscriptionId:r?.subscription_id??null,
 closure:{eligible:Boolean(r&&r.validity_type_snapshot==="UNTIL_MARRIED"&&!pending),history:rows.map(closureSummary),automaticRefund:false}};
}
const orderColumns=`o.order_id,o.plan_code,o.plan_name,o.amount_paise,o.currency,o.status,o.methods,o.environment,o.subscription_id,
 o.created_at,o.expires_at,o.provider_order_id,o.updated_at,p.matrimony_id,g.account_code`;
function adminOrder(r){return {...paymentSummary(r),matrimonyId:r.matrimony_id,accountCode:r.account_code,updatedAt:r.updated_at};}
export async function orders(db,environment,{limit,before,status,matrimonyId}){
 const args=[paymentEnvironment(environment)],conditions=["o.environment=$1"];
 if(before){args.push(before);conditions.push(`(o.created_at,o.order_id) < (SELECT c.created_at,c.order_id FROM ${ns}.payment_orders c WHERE c.order_id=$${args.length} AND c.environment=$1)`);}
 if(status){args.push(status);conditions.push("o.status=$"+args.length);}
 if(matrimonyId){args.push(matrimonyId);conditions.push("p.matrimony_id=$"+args.length);}
 args.push(limit+1);
 const {rows}=await db.query(`SELECT ${orderColumns} FROM ${ns}.payment_orders o
 JOIN ${ns}.member_profiles p USING(profile_id) JOIN ${ns}.payment_gateway_accounts g USING(payment_account_id)
 WHERE ${conditions.join(" AND ")} ORDER BY o.created_at DESC,o.order_id DESC LIMIT $${args.length}`,args);
 return paged(rows,limit,adminOrder,r=>r.order_id);
}
export async function orderDetail(db,environment,id){
 const {rows:[r]}=await db.query(`SELECT ${orderColumns} FROM ${ns}.payment_orders o
 JOIN ${ns}.member_profiles p USING(profile_id) JOIN ${ns}.payment_gateway_accounts g USING(payment_account_id)
 WHERE o.environment=$1 AND o.order_id=$2`,[paymentEnvironment(environment),id]);
 if(!r)return null;
 // No raw webhook, key, payment session, customer phone or card data.
 const {rows:tx}=await db.query(`SELECT provider_payment_id,amount_paise,currency,status,captured,method,updated_at FROM ${ns}.payment_transactions
 WHERE order_id=$1 ORDER BY updated_at DESC,provider_payment_id LIMIT 101`,[id]);
 const {rows:[refund]}=await db.query(`SELECT refund_id,amount_paise,status,refund_arn,updated_at FROM ${ns}.payment_refunds WHERE order_id=$1`,[id]);
 const {rows:settlements}=await db.query(`SELECT settlement_id,provider_payment_id,settlement_utr,status,gross_paise,fee_paise,fee_tax_paise,net_paise,updated_at
 FROM ${ns}.payment_settlements WHERE order_id=$1 ORDER BY updated_at DESC,settlement_id LIMIT 101`,[id]);
 return {...adminOrder(r),transactions:tx.slice(0,100).map(t=>({transactionId:t.provider_payment_id,amountPaise:Number(t.amount_paise),
  currency:t.currency,status:t.status,captured:t.captured,method:t.method,updatedAt:t.updated_at})),transactionsTruncated:tx.length>100,
  refund:refund?{refundId:refund.refund_id,amountPaise:Number(refund.amount_paise),status:refund.status,reference:refund.refund_arn,updatedAt:refund.updated_at}:null,
  settlements:settlements.slice(0,100).map(t=>({settlementId:t.settlement_id,transactionId:t.provider_payment_id,utr:t.settlement_utr,
    status:t.status,grossPaise:t.gross_paise==null?null:Number(t.gross_paise),feePaise:t.fee_paise==null?null:Number(t.fee_paise),
    feeTaxPaise:t.fee_tax_paise==null?null:Number(t.fee_tax_paise),netPaise:t.net_paise==null?null:Number(t.net_paise),updatedAt:t.updated_at})),
  settlementsTruncated:settlements.length>100};
}
export async function audit(db,{limit,before}){
 const {rows}=await db.query(`SELECT audit_id::text,admin_user_id::text,action,reference,details,created_at FROM ${ns}.membership_operations_audit
 WHERE ($1::bigint IS NULL OR audit_id<$1) ORDER BY audit_id DESC LIMIT $2`,[before,limit+1]);
 return paged(rows,limit,r=>({auditId:r.audit_id,adminUserId:r.admin_user_id,action:r.action,reference:r.reference,details:r.details,createdAt:r.created_at}),r=>r.audit_id);
}

export async function setMemberStatus(db,a,matrimonyId,input){
 const {rows:[r]}=await db.query(`SELECT ${ns}.set_member_operational_status($1,$2,$3,$4,$5,$6,$7,$8) AS account_status`,
 [...adminArgs(a),matrimonyId,input.expectedStatus,input.status,input.reason]);
 return {matrimonyId,accountStatus:r.account_status,previousSessionsRevoked:true};
}
