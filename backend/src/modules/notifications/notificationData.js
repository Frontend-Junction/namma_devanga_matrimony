import { isCurrentMembershipNotice } from "../operations/lifecycle.notifications.js";
import { newResetToken,resetDigest } from "../auth/passwordRecovery.service.js";
const ns="namma_devanga_matrimony";
const memberColumns="p.full_name AS name,p.matrimony_id AS \"matrimonyId\"";
const approved="u.role='MEMBER' AND u.account_status='ACTIVE' AND p.approval_status='APPROVED' AND u.email_verified_at IS NOT NULL AND u.mobile_verified_at IS NOT NULL";
const verified="u.email_verified_at IS NOT NULL AND ($3<>'production' OR u.email_verification_mode='SMTP')";
const digits=(id,prefix,suffix="")=>{
 const m=new RegExp("^"+prefix+"([1-9][0-9]{0,18})"+suffix+"$").exec(id);
 return m&&BigInt(m[1])<=9223372036854775807n?m[1]:null;
};
// Source data is reloaded from DB by trusted event ID + recipient, never by
// arbitrary public payload. Missing/stale historical events are skipped.
export async function loadNotificationData(db,row,env,{tokenFactory=newResetToken}={}){
 const event=row.event_type,recipient=row.recipient,production=env.NODE_ENV;
 if(event==="PROFILE_APPROVED"||event==="PROFILE_REJECTED"){
  const id=digits(row.event_id,"profile-review:");if(!id)return null;
  const {rows:[r]}=await db.query(`SELECT ${memberColumns},h.reason FROM ${ns}.profile_review_history h
   JOIN ${ns}.member_profiles p USING(profile_id) JOIN ${ns}.users u USING(user_id)
   WHERE h.review_id=$1 AND u.email=$2 AND ${verified} AND u.role='MEMBER'
   AND h.new_status=$4 AND p.approval_status=h.new_status AND u.account_status='ACTIVE'
   AND NOT EXISTS(SELECT 1 FROM ${ns}.profile_review_history newer WHERE newer.profile_id=h.profile_id AND newer.review_id>h.review_id)`,
   [id,recipient,production,event==="PROFILE_APPROVED"?"APPROVED":"REJECTED"]);
  return r??null;
 }
 if(event==="INTEREST_RECEIVED"){
  // Only count still-pending interests owned by the current verified recipient.
  const {rows:[r]}=await db.query(`SELECT ${memberColumns},count(*)::int AS count FROM ${ns}.email_notification_queue q
   JOIN ${ns}.member_interests i ON i.interest_id=CASE WHEN q.event_id ~ '^interest:[1-9][0-9]{0,17}:received$' THEN split_part(q.event_id,':',2)::bigint END
   JOIN ${ns}.member_profiles p ON p.profile_id=i.recipient_profile_id JOIN ${ns}.users u USING(user_id)
   WHERE q.digest_id=$1 AND q.status='SENDING' AND q.event_type='INTEREST_RECEIVED' AND q.recipient=$2
    AND i.status='PENDING' AND u.email=$2 AND ${approved} AND ${verified}
   GROUP BY p.full_name,p.matrimony_id`,[row.digest_id,recipient,production]);
  return r?.count>0?r:null;
 }
 if(event==="INTEREST_ACCEPTED"){
  const id=digits(row.event_id,"interest:",":accepted");if(!id)return null;
  const {rows:[r]}=await db.query(`SELECT ${memberColumns} FROM ${ns}.member_interests i
   JOIN ${ns}.member_profiles p ON p.profile_id=i.sender_profile_id JOIN ${ns}.users u USING(user_id)
   WHERE i.interest_id=$1 AND i.status='ACCEPTED' AND u.email=$2 AND ${approved} AND ${verified}`,[id,recipient,production]);
  return r??null;
 }
 if(["PAYMENT_SUCCESS","PAYMENT_FAILED","REFUND_SUCCESS"].includes(event)){
  if(!/^ndm_[a-f0-9]{32}$/.test(row.event_id))return null;
  const base=`FROM ${ns}.payment_orders o JOIN ${ns}.users u ON u.user_id=o.user_id
    JOIN ${ns}.member_profiles p ON p.profile_id=o.profile_id AND p.user_id=u.user_id`;
  const owner=`o.order_id=$1 AND u.email=$2 AND ${verified} AND o.environment=$4 AND u.role='MEMBER'`;
  const params=[row.event_id,recipient,production,production==="production"?"live":"test"];
  if(event==="PAYMENT_SUCCESS"){
   const {rows:[r]}=await db.query(`SELECT ${memberColumns},o.order_id AS "orderId",o.plan_name AS "planName",o.amount_paise AS "amountPaise",
    t.provider_payment_id AS "transactionId",t.method,s.starts_at AS "confirmedAt",s.ends_at AS "endsAt",s.contact_limit_snapshot AS "contactLimit"
    ${base} JOIN ${ns}.member_subscriptions s ON s.subscription_id=o.subscription_id
    JOIN ${ns}.payment_transactions t ON t.order_id=o.order_id AND t.payment_account_id=o.payment_account_id
    WHERE ${owner} AND o.status='PAID' AND t.status='SUCCESS' AND t.captured AND t.currency=o.currency AND t.amount_paise=o.amount_paise
    AND (SELECT count(*) FROM ${ns}.payment_transactions x WHERE x.order_id=o.order_id AND x.status='SUCCESS')=1`,params);
   return r??null;
  }
  if(event==="PAYMENT_FAILED"){
   const {rows:[r]}=await db.query(`SELECT ${memberColumns},o.order_id AS "orderId",o.amount_paise AS "amountPaise" ${base}
    WHERE ${owner} AND o.status='EXPIRED' AND o.subscription_id IS NULL
    AND EXISTS(SELECT 1 FROM ${ns}.payment_transactions t WHERE t.order_id=o.order_id AND t.status='FAILED')
    AND NOT EXISTS(SELECT 1 FROM ${ns}.payment_transactions t WHERE t.order_id=o.order_id AND t.status IN ('SUCCESS','PENDING'))`,params);
   return r??null;
  }
  const {rows:[r]}=await db.query(`SELECT ${memberColumns},o.order_id AS "orderId",r.refund_id AS "refundId",r.provider_refund_id AS "providerRefundId",
   r.refund_arn AS "refundArn",r.amount_paise AS "amountPaise",r.updated_at AS "confirmedAt" ${base}
   JOIN ${ns}.payment_refunds r USING(order_id) WHERE ${owner} AND o.status='REFUNDED' AND r.status='SUCCESS' AND r.amount_paise=o.amount_paise`,params);
  return r??null;
 }
 if(event.startsWith("PLAN_")){
  const id=digits(row.event_id,"membership:");if(!id||!await isCurrentMembershipNotice(db,row,production))return null;
  const {rows:[r]}=await db.query(`SELECT ${memberColumns},s.plan_name_snapshot AS "planName",s.ends_at AS "endsAt" FROM ${ns}.member_subscriptions s
   JOIN ${ns}.member_profiles p USING(profile_id) JOIN ${ns}.users u USING(user_id)
   WHERE s.subscription_id=$1 AND u.email=$2 AND ${approved} AND ${verified} AND s.ends_at IS NOT NULL`,[id,recipient,production]);
  return r??null;
 }
 if(event==="PASSWORD_RESET"){
  const id=/^password-reset:([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/.exec(row.event_id)?.[1];if(!id)return null;
  const token=tokenFactory();
  const ttl=env.EMAIL_PASSWORD_RESET_TTL_MINUTES;
  const {rows:[r]}=await db.query(`SELECT ${ns}.issue_member_password_reset($1,$2,$3,$4,$5) AS issued`,[id,recipient,production,resetDigest(token),ttl]);
  if(r?.issued!==true)return null;
  const {rows:[profile]}=await db.query(`SELECT ${memberColumns} FROM ${ns}.member_profiles p JOIN ${ns}.users u USING(user_id) WHERE u.email=$1 AND ${approved}`,[recipient]);
  return profile?{name:profile.name,token,ttlMinutes:ttl}:null;
 }
 return null;
}
