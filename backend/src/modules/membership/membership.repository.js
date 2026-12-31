import { getViewer } from "../members/member.repository.js";
export { getViewer };
const ns="namma_devanga_matrimony";
const str=(v,max)=>typeof v==="string"?v.slice(0,max):"";
export function escapeHtml(v){
  return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
export function descriptionContent(raw){
  return {intro:str(raw?.intro,1000),
    highlights:Array.isArray(raw?.highlights)?raw.highlights.filter(x=>typeof x==="string").slice(0,12).map(x=>str(x,300)):[]};
}
export function validityLabel(row){
  return row.validity_type==="UNTIL_MARRIED"?"Till you marry":
    row.validity_type==="MONTHS"?(row.duration_months===12?"1 year":row.duration_months+(row.duration_months===1?" month":" months")):"Free membership";
}
export function planSummary(row){
  const description=descriptionContent(row.description);
  const benefits=["Unlimited profile visits","Unlimited interests sent","Unlimited profile photo views","Access to partner matches"];
  if(row.kind==="PAID")benefits.unshift("View phone and email of up to "+Number(row.contact_limit)+" distinct profiles");
  else benefits.unshift("Contact details available with a paid membership");
  if(row.relationship_manager===true)benefits.push("Dedicated relationship manager");
  return {
    planId:String(row.plan_id),planCode:row.plan_code,displayName:row.display_name,
    kind:row.kind,pricePaise:row.price_paise==null?null:Number(row.price_paise),
    priceInr:row.price_paise==null?null:Number(row.price_paise)/100,currency:row.currency,
    validityType:row.validity_type,durationMonths:row.duration_months??null,validityLabel:validityLabel(row),
    contactLimit:Number(row.contact_limit),relationshipManager:row.relationship_manager===true,
    unlimitedProfileVisits:true,unlimitedInterests:true,
    description,benefits,
    // Fixed HTML tags only. All editable strings are escaped as text;
    // do not append arbitrary DB HTML or mark raw strings as trusted.
    descriptionHtml:"<p>"+escapeHtml(description.intro)+"</p><ul>"+
      [...benefits,...description.highlights].map(v=>"<li>"+escapeHtml(v)+"</li>").join("")+"</ul>"
  };
}
export function contactUsage(limit,used){
  const n=Number(used??0),max=Number(limit);
  return {limit:max,used:n,remaining:Math.max(0,max-n)};
}
export function subscriptionSummary(row){
  return {subscriptionId:row.subscription_id==null?null:String(row.subscription_id),
    plan:planSummary(row),startsAt:row.starts_at??null,endsAt:row.ends_at??null,
    status:row.subscription_id==null?"FREE":row.effective_status??"ACTIVE",
    usage:{contacts:contactUsage(row.contact_limit,row.contacts_used)}};
}
export async function listPlans(db){
  const {rows}=await db.query(`SELECT plan_id::text,plan_code,display_name,description,kind,price_paise,currency,
    validity_type,duration_months,contact_limit,relationship_manager,badge_text
    FROM ${ns}.membership_plan_prices WHERE kind='PAID' AND is_published ORDER BY sort_order,plan_id`);
  return {purchaseAvailable:false,plans:rows.map(row=>({...planSummary(row),badgeText:row.badge_text??null,
    priceConfigured:row.price_paise!=null,purchaseAvailable:false}))};
}
export async function currentMembership(db,viewer){
  const {rows}=await db.query(`SELECT m.*,p.contact_sharing_enabled,
    (SELECT count(*)::text FROM ${ns}.member_contact_unlocks c WHERE c.subscription_id=m.subscription_id) AS contacts_used
    FROM ${ns}.effective_member_membership($1,CURRENT_TIMESTAMP) m
    JOIN ${ns}.member_profiles p ON p.profile_id=$1`,[viewer.profile_id]);
  const row=rows[0];if(!row)return null;
  return {...subscriptionSummary(row),contactSharingEnabled:row.contact_sharing_enabled===true,purchaseAvailable:false};
}
export async function subscriptionHistory(db,viewer,{page,pageSize}){
  const {rows:[count]}=await db.query(`SELECT count(*)::text AS total FROM ${ns}.member_subscriptions s WHERE s.profile_id=$1`,[viewer.profile_id]);
  const {rows}=await db.query(`SELECT s.subscription_id::text,s.plan_id::text,s.plan_code_snapshot AS plan_code,
    s.plan_name_snapshot AS display_name,'PAID' AS kind,s.price_paise_snapshot AS price_paise,s.currency,
    s.validity_type_snapshot AS validity_type,s.duration_months_snapshot AS duration_months,
    s.contact_limit_snapshot AS contact_limit,s.relationship_manager_snapshot AS relationship_manager,
    s.description_snapshot AS description,s.starts_at,s.ends_at,s.created_at,s.cancelled_at,
    (SELECT count(*)::text FROM ${ns}.member_contact_unlocks c WHERE c.subscription_id=s.subscription_id) AS contacts_used,
    CASE WHEN s.status='CANCELLED' THEN 'CANCELLED'
         WHEN s.status='EXPIRED' OR (s.ends_at IS NOT NULL AND s.ends_at<=CURRENT_TIMESTAMP) THEN 'EXPIRED'
         WHEN s.starts_at>CURRENT_TIMESTAMP THEN 'SCHEDULED' ELSE 'ACTIVE' END AS effective_status
    FROM ${ns}.member_subscriptions s WHERE s.profile_id=$1
    ORDER BY s.created_at DESC,s.subscription_id DESC LIMIT $2 OFFSET $3`,[viewer.profile_id,pageSize,(page-1)*pageSize]);
  return {page,pageSize,total:Number(count.total),subscriptions:rows.map(row=>({...subscriptionSummary(row),createdAt:row.created_at,cancelledAt:row.cancelled_at}))};
}
const args=a=>[a.userId,a.sessionId,a.environment];
export async function unlockContact(db,actor,matrimonyId){
  const {rows:[row]}=await db.query(`SELECT * FROM ${ns}.unlock_member_contact($1,$2,$3,$4)`,[...args(actor),matrimonyId]);
  if(!row)throw new Error("Contact unlock result unavailable.");
  return {matrimonyId,subscriptionId:String(row.subscription_id),contacts:{mobile:row.phone,email:row.email},
    newlyUnlocked:row.newly_unlocked===true,usage:{contacts:contactUsage(row.contact_limit,row.contacts_used)}};
}
export async function setContactSharing(db,actor,enabled){
  const {rows:[row]}=await db.query(`SELECT ${ns}.set_member_contact_sharing($1,$2,$3,$4) AS enabled`,[...args(actor),enabled]);
  if(!row)throw new Error("Contact sharing update unavailable.");
  return {contactSharingEnabled:row.enabled===true};
}
