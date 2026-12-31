import { buildSearch,summary,memberBrowseSql,getViewer,occupationFilter,qualificationFilter,flexibleContains } from "../members/member.repository.js";

export { getViewer };
const ns="namma_devanga_matrimony";
const {base,primaryJoin,selectSummary}=memberBrowseSql;
const actorArgs=a=>[a.userId,a.sessionId,a.environment];
const pairJoin=(member,other)=>`LEFT JOIN ${ns}.member_interests i
 ON LEAST(i.sender_profile_id,i.recipient_profile_id)=LEAST(${member}::bigint,${other})
 AND GREATEST(i.sender_profile_id,i.recipient_profile_id)=GREATEST(${member}::bigint,${other})
 AND i.superseded_at IS NULL`;
const relationshipColumns="(f.owner_profile_id IS NOT NULL) AS is_favorite,i.interest_id::text AS interest_id,i.sender_profile_id::text AS sender_profile_id,i.status AS interest_status";
function relationshipJoins(profile,viewer="$1"){
  return `LEFT JOIN ${ns}.member_favorites f ON f.owner_profile_id=${viewer}::bigint AND f.favorite_profile_id=${profile}
    ${pairJoin(viewer,profile)}`;
}
export function relationship(row,viewerId){
  return {isFavorite:row.is_favorite===true,interest:row.interest_id?{
    interestId:String(row.interest_id),status:row.interest_status,
    direction:String(row.sender_profile_id)===String(viewerId)?"SENT":"RECEIVED",
  }:null};
}

export async function getPreferences(db,viewer){
  return (await db.query(`SELECT pp.*,g.code AS own_gender,
    a1.numeric_value AS age_min,a2.numeric_value AS age_max,
    h1.numeric_value AS height_min,h2.numeric_value AS height_max
    FROM ${ns}.member_profiles own
    JOIN shared.genders g ON g.id=own.gender_id
    LEFT JOIN ${ns}.member_partner_preferences pp ON pp.profile_id=own.profile_id
    LEFT JOIN shared.age_options a1 ON a1.id=pp.partner_age_min_id
    LEFT JOIN shared.age_options a2 ON a2.id=pp.partner_age_max_id
    LEFT JOIN shared.height_options h1 ON h1.id=pp.partner_height_min_id
    LEFT JOIN shared.height_options h2 ON h2.id=pp.partner_height_max_id
    WHERE own.profile_id=$1`,[viewer.profile_id])).rows[0]??{};
}

// Match exactly the member's specified structured selections; omit empty
// constraints. Text preferences match literal case-insensitive substrings.
// No caller-provided SQL, SQL identifiers, or demographic filter overrides.
export function buildMatch(viewer,environment,pref={}){
  const canonical={},heights={},fields=[];
  const addField=(name)=>fields.push(name);
  const map=[
    ["partner_qualification_id","education","qualification"],
    ["partner_caste_id","caste","caste"],
    ["partner_marital_status_id","maritalStatus","marital_status"],
    ["partner_mother_tongue_id","motherTongue","mother_tongue"],
    ["partner_rashi_id","rashi","rashi"],
    ["partner_employment_status_id","employmentStatus","employment_status"],
    ["partner_annual_income_id","annualIncome","annual_income"],
    ["partner_native_state_id","nativeState","native_state"],
    ["partner_native_district_id","nativeDistrict","native_district"],
  ];
  for(const [col,key,suffix] of map)if(pref[col]!=null && !(key==="education" && pref.partner_qualification_ids?.length)){
    canonical[key]=pref[col];addField(key);
    const other=pref["partner_"+suffix+"_other"];
    if(other)canonical[key+"Other"]=other;
  }
  for(const [col,key] of [["age_min","ageMin"],["age_max","ageMax"]])if(pref[col]!=null){canonical[key]=Number(pref[col]);addField(key);}
  for(const [col,key] of [["height_min","heightMin"],["height_max","heightMax"]])if(pref[col]!=null){heights[key]=Number(pref[col]);addField(key);}
  if(pref.partner_sub_community){canonical.subCommunity=pref.partner_sub_community;addField("subCommunity");}
  const built=buildSearch(viewer,environment,{canonical,heights});
  const args=built.args,extra=[];
  const bind=v=>{args.push(v);return "$"+args.length;};
  const gender=pref.own_gender==="MALE_GROOM"?"FEMALE_BRIDE":pref.own_gender==="FEMALE_BRIDE"?"MALE_GROOM":pref.own_gender||null;
  // Gender eligibility already enforced by buildSearch using the authenticated profile.
  if(pref.partner_qualification_ids?.length){extra.push(qualificationFilter(pref.partner_qualification_ids,pref.partner_qualifications_other,bind));addField("qualifications");}
  if(pref.partner_course_ids?.length){extra.push("e.course_id=ANY("+bind(pref.partner_course_ids)+"::integer[])");addField("courses");if(pref.partner_courses_other)extra.push("(NOT coalesce(co.requires_other,false) OR "+flexibleContains("e.course_other",[pref.partner_courses_other],bind)+")");}
  for(const [key,col,name] of [
    ["partner_physical_status_id","p.physical_status_id","physicalStatus"],
    ["partner_nakshatra_id","p.nakshatra_id","nakshatra"],
    ["partner_kuja_dosham_id","p.kuja_dosham_id","kujaDosham"],
    ["partner_citizenship_id","e.citizenship_id","citizenship"],
    ["partner_employment_sector_id","e.employment_sector_id","employmentSector"],
    ["partner_eating_habits_id","p.eating_habits_id","eatingHabits"],
    ["partner_smoking_habits_id","p.smoking_habits_id","smokingHabits"],
    ["partner_drinking_habits_id","p.drinking_habits_id","drinkingHabits"],
  ])if(pref[key]!=null){
    extra.push(col+"="+bind(pref[key]));addField(name);
    if(name==="nakshatra"&&pref.partner_nakshatra_other) extra.push("lower(p.nakshatra_other)=lower("+bind(pref.partner_nakshatra_other)+"::text)");
    if(name==="citizenship"&&pref.partner_citizenship_other) extra.push("lower(e.citizenship_other)=lower("+bind(pref.partner_citizenship_other)+"::text)");
    if(name==="employmentSector"&&pref.partner_employment_sector_other)
      extra.push("lower(e.employment_sector_other)=lower("+bind(pref.partner_employment_sector_other)+"::text)");
  }
  if(pref.partner_occupation_ids?.length){extra.push(occupationFilter(pref.partner_occupation_ids,pref.partner_occupations_other,bind));addField("occupations");}
  for(const [key,expr,name] of [
    ["partner_education","concat_ws(' ',coalesce(e.education_other,q.name),coalesce(e.course_other,co.name),e.education_detail)","educationText"],
    ["partner_location","concat_ws(' ',p.current_city,e.work_location,coalesce(p.native_state_other,st.name),coalesce(p.native_district_other,dt.name))","location"],
    ["partner_occupation","concat_ws(' ',e.occupation,e.occupation_detail)","occupation"],
  ])if(pref[key]&&!(key==="partner_occupation"&&pref.partner_occupation_ids?.length)){extra.push("strpos(lower("+expr+"),lower("+bind(pref[key])+"::text))>0");addField(name);}
  // partner_expectations is descriptive narrative, not an automated filter.
  return {args,where:built.where+(extra.length?" AND "+extra.join(" AND "):""),fields,gender};
}
const pageArgs=(args,page,pageSize)=>[...args,pageSize,(page-1)*pageSize];
const pageSQL=args=>`LIMIT $${args.length+1} OFFSET $${args.length+2}`;

export async function listMatches(db,viewer,environment,{page,pageSize}){
  const pref=await getPreferences(db,viewer);
  const {where,args,fields,gender}=buildMatch(viewer,environment,pref);
  const {rows:[count]}=await db.query(`SELECT count(*)::text AS total ${base} ${where}`,args);
  const {rows}=await db.query(`SELECT ${selectSummary},${relationshipColumns}
    ${base} ${primaryJoin} ${relationshipJoins("p.profile_id")} ${where}
    ORDER BY p.created_at DESC,p.profile_id DESC ${pageSQL(args)}`,pageArgs(args,page,pageSize));
  return {page,pageSize,total:Number(count.total),appliedPreferenceFields:fields,genderDefault:gender,
    profiles:rows.map(row=>({...summary(row,viewer),...relationship(row,viewer.profile_id)}))};
}

// Only candidate summaries selected by the SAME Batch 8 eligibility rules.
// Historical interactions remain visible with a redacted unavailable card,
// so owner can remove a favorite or close a pending interest.
function eligibleCte(viewer,environment){
  const {where,args}=buildSearch(viewer,environment);
  return {args,sql:`WITH eligible AS (SELECT ${selectSummary} ${base} ${primaryJoin} ${where})`};
}
function safeCandidate(row,viewer){
  return row.matrimony_id?{available:true,profile:summary(row,viewer)}:{available:false,profile:null};
}
export async function listFavorites(db,viewer,environment,{page,pageSize}){
  const {args,sql}=eligibleCte(viewer,environment);
  const {rows:[count]}=await db.query(`SELECT count(*)::text AS total FROM ${ns}.member_favorites f WHERE f.owner_profile_id=$1`,[viewer.profile_id]);
  const {rows}=await db.query(`${sql}
    SELECT c.*,known.matrimony_id AS target_id,f.created_at AS favorited_at,true AS is_favorite,
      i.interest_id::text AS interest_id,i.sender_profile_id::text AS sender_profile_id,i.status AS interest_status
    FROM ${ns}.member_favorites f
    JOIN ${ns}.member_profiles known ON known.profile_id=f.favorite_profile_id
    LEFT JOIN eligible c ON c.profile_id=known.profile_id::text
    ${pairJoin("$1","known.profile_id")}
    WHERE f.owner_profile_id=$1
    ORDER BY f.created_at DESC,f.favorite_profile_id DESC ${pageSQL(args)}`,pageArgs(args,page,pageSize));
  return {page,pageSize,total:Number(count.total),favorites:rows.map(r=>({
    matrimonyId:r.target_id,favoritedAt:r.favorited_at,...safeCandidate(r,viewer),...relationship(r,viewer.profile_id)
  }))};
}
function interestListFilter(direction,status){
  // Both choices are server owned; no raw request string is interpolated.
  if(!["sent","received"].includes(direction))throw new Error("Invalid list direction.");
  return {mine:direction==="sent"?"i.sender_profile_id":"i.recipient_profile_id",
    other:direction==="sent"?"i.recipient_profile_id":"i.sender_profile_id",
    status:status==="ALL"?null:status};
}
export async function listInterests(db,viewer,environment,{direction,status,page,pageSize}){
  const {mine,other,status:filter}=interestListFilter(direction,status);
  const {rows:[count]}=await db.query(`SELECT count(*)::text AS total FROM ${ns}.member_interests i
    WHERE ${mine}=$1 AND i.superseded_at IS NULL AND ($2::text IS NULL OR i.status=$2)`,[viewer.profile_id,filter]);
  const {args,sql}=eligibleCte(viewer,environment);args.push(filter);
  const {rows}=await db.query(`${sql}
    SELECT c.*,known.matrimony_id AS target_id,i.interest_id::text AS interest_id,i.status AS interest_status,
    i.created_at AS interest_created_at,i.updated_at AS interest_updated_at,i.responded_at,i.withdrawn_at,
    (f.owner_profile_id IS NOT NULL) AS is_favorite
    FROM ${ns}.member_interests i
    JOIN ${ns}.member_profiles known ON known.profile_id=${other}
    LEFT JOIN eligible c ON c.profile_id=known.profile_id::text
    LEFT JOIN ${ns}.member_favorites f ON f.owner_profile_id=$1 AND f.favorite_profile_id=known.profile_id
    WHERE ${mine}=$1 AND i.superseded_at IS NULL AND ($3::text IS NULL OR i.status=$3)
    ORDER BY i.created_at DESC,i.interest_id DESC ${pageSQL(args)}`,pageArgs(args,page,pageSize));
  return {page,pageSize,total:Number(count.total),direction:direction.toUpperCase(),status,
    interests:rows.map(r=>({
      interestId:r.interest_id,matrimonyId:r.target_id,direction:direction.toUpperCase(),status:r.interest_status,
      createdAt:r.interest_created_at,updatedAt:r.interest_updated_at,respondedAt:r.responded_at,withdrawnAt:r.withdrawn_at,
      ...safeCandidate(r,viewer),isFavorite:r.is_favorite,
      canAccept:direction==="received"&&r.interest_status==="PENDING"&&Boolean(r.matrimony_id),
      canReject:direction==="received"&&r.interest_status==="PENDING",
      canWithdraw:direction==="sent"&&r.interest_status==="PENDING"
    }))};
}
export async function relationships(db,viewer,environment,ids){
  const {where,args}=buildSearch(viewer,environment);
  const {rows}=await db.query(`SELECT p.matrimony_id,${relationshipColumns}
    ${base} ${relationshipJoins("p.profile_id")} ${where} AND p.matrimony_id=ANY($3::text[])`,[...args,ids]);
  // Missing/unavailable candidates are omitted, just like browse.
  return {relationships:rows.map(row=>({matrimonyId:row.matrimony_id,...relationship(row,viewer.profile_id)}))};
}
export async function setFavorite(db,actor,id,add){
  const {rows}=await db.query(`SELECT * FROM ${ns}.set_member_favorite($1,$2,$3,$4,$5)`,[...actorArgs(actor),id,add]);
  if(rows.length!==1)throw new Error("Favorite result unavailable.");
  return rows[0];
}
export async function sendInterest(db,actor,id){
  const {rows}=await db.query(`SELECT * FROM ${ns}.send_member_interest($1,$2,$3,$4)`,[...actorArgs(actor),id]);
  if(rows.length!==1)throw new Error("Interest result unavailable.");
  return rows[0];
}
export async function respondInterest(db,actor,id,action){
  const {rows}=await db.query(`SELECT * FROM ${ns}.respond_member_interest($1,$2,$3,$4,$5)`,[...actorArgs(actor),id,action]);
  if(rows.length!==1)throw new Error("Interest result unavailable.");
  return rows[0];
}
