import { SEARCH_MASTERS } from "./member.validation.js";
import { getProfileDetail as getOwnDetail } from "../admin/admin.repository.js";

const ns="namma_devanga_matrimony";
const today="(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date";
const actorArgs=(a)=>[a.userId,a.sessionId,a.environment];
const eligible=(alias,profile,env)=>`
  ${alias}.role='MEMBER' AND ${alias}.account_status='ACTIVE' AND ${profile}.approval_status='APPROVED'
  AND ${alias}.email_verified_at IS NOT NULL AND ${alias}.mobile_verified_at IS NOT NULL
  AND (${env}::text<>'production' OR (${alias}.email_verification_mode='SMTP' AND ${alias}.mobile_verification_mode='SMS'))`;
const viewerSQL=`SELECT p.profile_id::text,p.matrimony_id,p.revision::text,p.updated_at
  FROM ${ns}.member_profiles p JOIN ${ns}.users u ON u.user_id=p.user_id
  JOIN ${ns}.auth_sessions s ON s.user_id=u.user_id
  WHERE u.user_id=$1 AND s.session_id=$2 AND s.environment=$3
    AND s.role_at_login='MEMBER' AND s.mfa_verified_at IS NULL AND s.revoked_at IS NULL
    AND s.expires_at>clock_timestamp() AND ${eligible("u","p","$3")}`;

export async function getViewer(db,actor){
  return (await db.query(viewerSQL,actorArgs(actor))).rows[0]??null;
}
export async function ownProfile(db,viewer){
  // Existing Batch 7 projection returns master IDs and display labels. The
  // caller only supplies the ID derived from the authenticated user/session.
  const detail=await getOwnDetail(db,viewer.matrimony_id);
  if(!detail)return null;
  return {
    matrimonyId:detail.matrimonyId,approvalStatus:detail.approvalStatus,accountStatus:detail.accountStatus,
    revision:viewer.revision,updatedAt:viewer.updated_at,createdAt:detail.createdAt,
    consentAt:detail.consentAt,consentVersion:detail.consentVersion,reviewedAt:detail.reviewedAt,
    reviewReason:detail.reviewReason,contacts:detail.contacts,values:detail.values,labels:detail.labels,
    photos:detail.photos.map(p=>({...p,url:"/api/v1/members/me/photos/"+p.photoId})),
  };
}
export async function ownPhoto(db,viewer,photoId){
  return (await db.query(`SELECT mime_type,image_data FROM ${ns}.member_profile_photos
    WHERE profile_id=$1 AND photo_id=$2`,[viewer.profile_id,photoId])).rows[0]??null;
}

// Only select explicit, purpose-relevant profile columns, not raw rows or
// contact/login information. No image bytes in list/detail JSON.
const base=`FROM ${ns}.member_profiles p
  JOIN ${ns}.users u ON u.user_id=p.user_id
  LEFT JOIN ${ns}.member_education e USING(profile_id)
  LEFT JOIN shared.profile_created_by pc ON pc.id=p.profile_for_id
  LEFT JOIN shared.genders g ON g.id=p.gender_id
  LEFT JOIN ${ns}.castes c ON c.id=p.caste_id
  LEFT JOIN shared.marital_statuses ms ON ms.id=p.marital_status_id
  LEFT JOIN shared.height_options h ON h.id=p.height_id
  LEFT JOIN shared.languages mt ON mt.id=p.mother_tongue_id
  LEFT JOIN shared.nakshatras n ON n.id=p.nakshatra_id
  LEFT JOIN shared.qualifications q ON q.id=e.education_id
  LEFT JOIN shared.courses co ON co.id=e.course_id
  LEFT JOIN shared.employment_statuses es ON es.id=e.employment_status_id
  LEFT JOIN shared.income_ranges inc ON inc.id=e.annual_income_id
  LEFT JOIN shared.states st ON st.id=p.native_state_id
  LEFT JOIN shared.districts dt ON dt.id=p.native_district_id`;
const primaryJoin=`LEFT JOIN ${ns}.member_profile_photos primary_photo ON primary_photo.profile_id=p.profile_id AND primary_photo.is_primary`;
const selectSummary=`p.profile_id::text AS profile_id,p.matrimony_id,p.full_name,p.current_city,
  extract(year FROM age(${today},p.date_of_birth))::int AS age,
  coalesce(p.profile_for_other,pc.name) AS profile_for,g.name AS gender,
  coalesce(p.caste_other,c.name) AS caste,p.sub_community,
  coalesce(p.marital_status_other,ms.name) AS marital_status,coalesce(p.height_other,h.name) AS height,
  h.numeric_value AS height_inches,coalesce(p.mother_tongue_other,mt.name) AS mother_tongue,
  coalesce(p.nakshatra_other,n.name) AS nakshatra,coalesce(e.education_other,q.name) AS education,
  coalesce(e.course_other,co.name) AS course,coalesce(e.employment_status_other,es.name) AS employment_status,
  coalesce(e.annual_income_other,inc.name) AS annual_income,e.occupation,
  coalesce(p.native_state_other,st.name) AS native_state,coalesce(p.native_district_other,dt.name) AS native_district,
  primary_photo.photo_id::text AS primary_photo_id`;
export function summary(row){
  return {matrimonyId:row.matrimony_id,fullName:row.full_name,age:row.age,gender:row.gender,
    profileFor:row.profile_for,caste:row.caste,subCommunity:row.sub_community,maritalStatus:row.marital_status,
    height:row.height,heightInches:row.height_inches,motherTongue:row.mother_tongue,nakshatra:row.nakshatra,
    education:row.education,course:row.course,employmentStatus:row.employment_status,annualIncome:row.annual_income,
    occupation:row.occupation,currentCity:row.current_city,nativeState:row.native_state,nativeDistrict:row.native_district,
    primaryPhoto:row.primary_photo_id?{photoId:row.primary_photo_id,url:"/api/v1/members/profiles/"+row.matrimony_id+"/photos/"+row.primary_photo_id}:null};
}

export function buildSearch(viewer,environment,{canonical={},heights={}}={}){
  const args=[viewer.profile_id,environment];
  const add=value=>{args.push(value);return "$"+args.length;};
  const filters=["p.profile_id<>$1::bigint",eligible("u","p","$2"),
    `p.date_of_birth<=(${today}-interval '18 years')::date`,
    `p.date_of_birth>(${today}-interval '121 years')::date`];
  if(canonical.ageMin!=null)filters.push(`p.date_of_birth<=(${today}-make_interval(years=>${add(canonical.ageMin)}::int))::date`);
  if(canonical.ageMax!=null)filters.push(`p.date_of_birth>(${today}-make_interval(years=>(${add(canonical.ageMax)}::int+1)))::date`);
  if(heights.heightMin!=null)filters.push("h.numeric_value>="+add(heights.heightMin));
  if(heights.heightMax!=null)filters.push("h.numeric_value<="+add(heights.heightMax));
  if(canonical.subCommunity!=null)filters.push("strpos(lower(p.sub_community),lower("+add(canonical.subCommunity)+"::text))>0");
  for(const m of SEARCH_MASTERS)if(canonical[m.key]!=null){
    filters.push(m.column+"="+add(canonical[m.key]));
    if(m.other&&canonical[m.key+"Other"]!=null)filters.push("lower("+m.other+")=lower("+add(canonical[m.key+"Other"])+"::text)");
  }
  return {args,where:"WHERE "+filters.join(" AND ")};
}
export async function browse(db,viewer,environment,resolved,{page,pageSize}){
  const {where,args}=buildSearch(viewer,environment,resolved);
  const count=await db.query(`SELECT count(*)::text AS total ${base} ${where}`,args);
  const total=Number(count.rows[0].total);
  const data=await db.query(`SELECT ${selectSummary} ${base} ${primaryJoin} ${where}
    ORDER BY p.created_at DESC,p.profile_id DESC LIMIT $${args.length+1} OFFSET $${args.length+2}`,[...args,pageSize,(page-1)*pageSize]);
  return {page,pageSize,total,profiles:data.rows.map(summary)};
}
export async function browseDetail(db,viewer,environment,matrimonyId){
  const {where,args}=buildSearch(viewer,environment);
  const row=(await db.query(`SELECT ${selectSummary},p.about_me,p.gotra,p.bedagu,p.kuladevaru,p.contact_sharing_enabled,
      coalesce(p.rashi_other,r.name) AS rashi,k.name AS kuja_dosham,
      eat.name AS eating_habits,sm.name AS smoking_habits,dr.name AS drinking_habits,
      coalesce(f.family_type_other,ft.name) AS family_type, f.siblings
    ${base} ${primaryJoin}
    LEFT JOIN shared.rashis r ON r.id=p.rashi_id
    LEFT JOIN shared.kuja_dosham_options k ON k.id=p.kuja_dosham_id
    LEFT JOIN shared.eating_habits eat ON eat.id=p.eating_habits_id
    LEFT JOIN shared.smoking_habits sm ON sm.id=p.smoking_habits_id
    LEFT JOIN shared.drinking_habits dr ON dr.id=p.drinking_habits_id
    LEFT JOIN ${ns}.member_family f ON f.profile_id=p.profile_id
    LEFT JOIN shared.family_types ft ON ft.id=f.family_type_id
    ${where} AND p.matrimony_id=$${args.length+1}`,[...args,matrimonyId])).rows[0];
  if(!row)return null;
  const photos=(await db.query(`SELECT photo_id::text,position,is_primary,mime_type,width,height
    FROM ${ns}.member_profile_photos WHERE profile_id=$1 ORDER BY position`,[row.profile_id])).rows;
  const languages=(await db.query(`SELECT coalesce(l.language_other,m.name) AS name
    FROM ${ns}.member_profile_languages l JOIN shared.languages m ON m.id=l.language_id
    WHERE l.profile_id=$1 ORDER BY m.name`,[row.profile_id])).rows;
  return {...summary(row),contactSharingEnabled:row.contact_sharing_enabled===true,aboutMe:row.about_me,gotra:row.gotra,bedagu:row.bedagu,kuladevaru:row.kuladevaru,
    rashi:row.rashi,kujaDosham:row.kuja_dosham,eatingHabits:row.eating_habits,smokingHabits:row.smoking_habits,
    drinkingHabits:row.drinking_habits,familyType:row.family_type,siblings:row.siblings,languages:languages.map(l=>l.name),
    photos:photos.map(p=>({photoId:p.photo_id,position:p.position,isPrimary:p.is_primary,mimeType:p.mime_type,
      width:p.width,height:p.height,url:"/api/v1/members/profiles/"+matrimonyId+"/photos/"+p.photo_id}))};
}
export async function browsePhoto(db,viewer,environment,matrimonyId,photoId){
  const {where,args}=buildSearch(viewer,environment);
  return (await db.query(`SELECT ph.mime_type,ph.image_data ${base}
    JOIN ${ns}.member_profile_photos ph ON ph.profile_id=p.profile_id
    ${where} AND p.matrimony_id=$${args.length+1} AND ph.photo_id=$${args.length+2}`,[...args,matrimonyId,photoId])).rows[0]??null;
}
export async function getSavedSearch(db,actor){
  return (await db.query(`SELECT criteria,updated_at FROM ${ns}.member_saved_searches WHERE user_id=$1`,[actor.userId])).rows[0]??null;
}
export async function saveSearch(db,actor,criteria){
  // Current session was checked in the transaction. A single row keyed only
  // by the authenticated user; no body/query ID can select another member.
  const row=(await db.query(`INSERT INTO ${ns}.member_saved_searches(user_id,criteria)
    VALUES ($1,$2::jsonb) ON CONFLICT(user_id) DO UPDATE
    SET criteria=EXCLUDED.criteria,updated_at=clock_timestamp()
    RETURNING criteria,updated_at`,[actor.userId,JSON.stringify(criteria)])).rows[0];
  return row;
}
export async function clearSearch(db,actor){
  await db.query(`DELETE FROM ${ns}.member_saved_searches WHERE user_id=$1`,[actor.userId]);
}
export async function submitEdit(db,actor,input,resolved,uploads){
  // Only transport new normalized images; existing photos are resolved and
  // retained by DB ownership checks. PostgreSQL stores BYTEA, not Base64 text.
  const encoded=uploads.map(p=>({mimeType:p.mime_type,data:p.image_data.toString("base64"),width:p.width,height:p.height}));
  const row=(await db.query(`SELECT * FROM ${ns}.submit_member_profile_edit($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb,$8,$9::jsonb)`,
    [...actorArgs(actor),input.revision,JSON.stringify(resolved.fields),JSON.stringify(resolved.languages),
      JSON.stringify(input.photoOrder),input.primaryPhotoIndex,JSON.stringify(encoded)])).rows[0];
  if(!row)throw new Error("Edit result unavailable.");
  return {matrimonyId:row.matrimony_id,revision:String(row.revision),approvalStatus:row.approval_status,updatedAt:row.updated_at,requiresSignIn:true};
}

// Batch 9: read-only server-owned fragments, preserving Batch 8 queries.
export const memberBrowseSql=Object.freeze({base,primaryJoin,selectSummary});
