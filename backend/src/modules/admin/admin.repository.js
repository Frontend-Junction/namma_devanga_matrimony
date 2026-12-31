import { MASTER_GROUPS } from "../masters/masters.constants.js";
import { PROFILE_FIELDS } from "../biodata/biodata.fields.js";

const ns="namma_devanga_matrimony";
const groups={...MASTER_GROUPS,districts:{table:"shared.districts"},courses:{table:"shared.courses"}};

export async function listProfiles(db,{status,page,pageSize,matrimonyId}){
  const args=[],conditions=[];
  if(status!=="ALL"){args.push(status);conditions.push("p.approval_status=$"+args.length);}
  if(matrimonyId){args.push(matrimonyId);conditions.push("p.matrimony_id=$"+args.length);}
  const where=conditions.length?"WHERE "+conditions.join(" AND "):"";
  const {rows}=await db.query(`SELECT p.matrimony_id,p.full_name,p.approval_status,
    p.created_at,p.reviewed_at,p.current_city,p.date_of_birth::text AS date_of_birth,
    g.name AS gender,c.name AS caste,
    u.account_status,u.email_verification_mode,u.mobile_verification_mode
    FROM ${ns}.member_profiles p JOIN ${ns}.users u ON u.user_id=p.user_id
    JOIN shared.genders g ON g.id=p.gender_id
    JOIN ${ns}.castes c ON c.id=p.caste_id
    ${where} ORDER BY p.created_at DESC,p.profile_id DESC LIMIT $${args.length+1} OFFSET $${args.length+2}`,
    [...args,pageSize,(page-1)*pageSize]);
  // A filtered ID is unique; all other totals come from the bounded counter view.
  const total=matrimonyId
    ? await db.query(`SELECT count(*)::text AS total FROM ${ns}.member_profiles p ${where}`,args)
    : await db.query(`SELECT CASE $1::text WHEN 'PENDING' THEN pending WHEN 'APPROVED' THEN approved WHEN 'REJECTED' THEN rejected ELSE total END AS total FROM ${ns}.admin_profile_totals`,[status]);
  return {page,pageSize,total:Number(total.rows[0].total),profiles:rows.map(r=>({
    matrimonyId:r.matrimony_id,fullName:r.full_name,approvalStatus:r.approval_status,
    createdAt:r.created_at,reviewedAt:r.reviewed_at,currentCity:r.current_city,dateOfBirth:r.date_of_birth,
    gender:r.gender,caste:r.caste,accountStatus:r.account_status,
    emailVerificationMode:r.email_verification_mode,mobileVerificationMode:r.mobile_verification_mode,
  }))};
}
export async function getProfileDetail(db,matrimonyId){
  const {rows}=await db.query(`SELECT to_jsonb(p) AS personal,to_jsonb(e) AS education,
    to_jsonb(f) AS family,to_jsonb(pp) AS partner,u.email,u.mobile,u.account_status,
    u.email_verified_at,u.mobile_verified_at,u.email_verification_mode,u.mobile_verification_mode,
    p.profile_id::text AS profile_id
    FROM ${ns}.member_profiles p JOIN ${ns}.users u ON u.user_id=p.user_id
    LEFT JOIN ${ns}.member_education e USING (profile_id)
    LEFT JOIN ${ns}.member_family f USING (profile_id)
    LEFT JOIN ${ns}.member_partner_preferences pp USING (profile_id)
    WHERE p.matrimony_id=$1`,[matrimonyId]);
  const row=rows[0]; if(!row)return null;
  const source={member_profiles:row.personal,member_education:row.education,
    member_family:row.family,member_partner_preferences:row.partner};
  const values={},labels={},requested=new Map();
  function add(group,id){
    if(id==null)return;
    if(!requested.has(group))requested.set(group,new Set());
    requested.get(group).add(id);
  }
  for(const [table,specs] of Object.entries(PROFILE_FIELDS)){
    for(const spec of specs){
      const value=source[table]?.[spec.column]??null;
      values[spec.key]=value;
      if(spec.kind==="master")add(spec.group,value);
      if(spec.kind==="masterList"){values[spec.key]=value ?? []; for(const id of values[spec.key])add(spec.group,id);}
      if(spec.otherColumn)values[spec.key+"Other"]=source[table]?.[spec.otherColumn]??null;
    }
  }
  if(values.timeOfBirth===null)values.timeOfBirth="unknown";
  else values.timeOfBirth=String(values.timeOfBirth).slice(0,5);
  const languageRows=(await db.query(`SELECT language_id,language_other FROM ${ns}.member_profile_languages
    WHERE profile_id=$1 ORDER BY language_id`,[row.profile_id])).rows;
  for(const l of languageRows)add("languages",l.language_id);
  values.languages=languageRows.map(l=>l.language_id);
  values.languagesOther=languageRows.find(l=>l.language_other)?.language_other??null;
  values.email=row.email; values.mobile=row.mobile;
  values.consent=Boolean(row.personal.consent_at);
  const maps=new Map();
  if(requested.size){
    const args=[],parts=[];
    for(const [group,ids] of requested){
      const meta=groups[group];
      if(!meta)throw new Error("Unknown internal master group.");
      args.push(group,[...ids]);
      parts.push(`SELECT $${args.length-1}::text AS master_group,id,name FROM ${meta.table} WHERE id=ANY($${args.length}::integer[])`);
    }
    const result=await db.query(parts.join(" UNION ALL "),args);
    for(const item of result.rows){
      if(!maps.has(item.master_group))maps.set(item.master_group,new Map());
      maps.get(item.master_group).set(item.id,item.name);
    }
  }
  for(const specs of Object.values(PROFILE_FIELDS)){
    for(const spec of specs.filter(s=>s.kind==="master")){
      labels[spec.key]=maps.get(spec.group)?.get(values[spec.key])??null;
    }
  }
  for(const specs of Object.values(PROFILE_FIELDS)) for(const spec of specs.filter(s=>s.kind==="masterList")) labels[spec.key]=values[spec.key].map(id=>maps.get(spec.group)?.get(id)??null);
  labels.languages=values.languages.map(id=>maps.get("languages")?.get(id)??null);
  const photos=(await db.query(`SELECT photo_id::text,position,is_primary,mime_type,size_bytes,width,height
    FROM ${ns}.member_profile_photos WHERE profile_id=$1 ORDER BY position`,[row.profile_id])).rows;
  const history=(await db.query(`SELECT review_id::text,admin_user_id::text,previous_status,new_status,reason,reviewed_at
    FROM ${ns}.profile_review_history WHERE profile_id=$1 ORDER BY reviewed_at DESC,review_id DESC`,[row.profile_id])).rows;
  return {matrimonyId,approvalStatus:row.personal.approval_status,accountStatus:row.account_status,
    createdAt:row.personal.created_at,consentAt:row.personal.consent_at,consentVersion:row.personal.consent_version,
    reviewedAt:row.personal.reviewed_at,reviewReason:row.personal.review_reason,
    contacts:{emailVerifiedAt:row.email_verified_at,mobileVerifiedAt:row.mobile_verified_at,
      emailVerificationMode:row.email_verification_mode,mobileVerificationMode:row.mobile_verification_mode},
    values,labels,photos:photos.map(p=>({
      photoId:p.photo_id,position:p.position,isPrimary:p.is_primary,mimeType:p.mime_type,sizeBytes:p.size_bytes,
      width:p.width,height:p.height,url:"/api/v1/admin/profiles/"+matrimonyId+"/photos/"+p.photo_id,
    })),history};
}
export async function getProfilePhoto(db,matrimonyId,photoId){
  const {rows}=await db.query(`SELECT ph.mime_type,ph.image_data FROM ${ns}.member_profile_photos ph
    JOIN ${ns}.member_profiles p USING (profile_id)
    WHERE p.matrimony_id=$1 AND ph.photo_id=$2`,[matrimonyId,photoId]);
  return rows[0]??null;
}
export async function decideProfile(db,{adminId,sessionId,environment,matrimonyId,decision,reason,adminMfaRequired=true}){
  const {rows}=await db.query(`SELECT * FROM ${ns}.review_pending_profile($1,$2,$3,$4,$5,$6,$7)`,
    [adminId,sessionId,environment,matrimonyId,decision,reason,adminMfaRequired]);
  if(rows.length!==1)throw new Error("Review failed.");
  return rows[0];
}
