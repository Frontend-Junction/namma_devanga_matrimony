import { AppError } from "../../utils/apiResponse.js";
import { PROFILE_FIELDS } from "../biodata/biodata.fields.js";
import { ageOn, blank, textValue, legacyMissingWeight } from "../biodata/biodata.validation.js";
import { findMaster } from "../biodata/biodata.masters.js";

const invalid = (field,msg) => new AppError(field+": "+msg,400,"INVALID_MEMBER_INPUT");
const object = v => v!==null && typeof v==="object" && !Array.isArray(v);
const unknown = (v,allowed) => Object.keys(v).some(k=>!allowed.has(k));
export function positiveBigint(value, field="id") {
  if (typeof value!=="string" || !/^[1-9]\d{0,18}$/.test(value) || BigInt(value)>9223372036854775807n)
    throw invalid(field,"Enter a valid ID (string).");
  return value;
}
export function matrimonyId(raw) {
  const v=typeof raw==="string"?raw.trim().toUpperCase():"";
  if (!/^NDM\d{8,19}$/.test(v)) throw invalid("matrimonyId","Enter a valid NDM Matrimony ID.");
  return v;
}
function integer(v,field,min,max,defaultValue) {
  if (v===undefined && defaultValue!==undefined) return defaultValue;
  if (typeof v==="string" && /^\d{1,4}$/.test(v)) v=Number(v);
  if (!Number.isInteger(v)||v<min||v>max) throw invalid(field,"Enter an integer between "+min+" and "+max+".");
  return v;
}
export function pagination(query={}) {
  if (!object(query) || unknown(query,new Set(["page","pageSize"]))) throw invalid("pagination","Unsupported paging parameter.");
  return {page:integer(query.page,"page",1,500,1),pageSize:integer(query.pageSize,"pageSize",1,50,20)};
}

// 20 conceptual fields: existing filters plus employment sector and occupation; course can be a list.
// Legacy scalar course remains accepted. Structured values are validated master
// selections. IDs and SQL columns originate solely from the server allowlist.
export const SEARCH_MASTERS=Object.freeze([
  {key:"profileFor",group:"profileCreators",column:"p.profile_for_id",other:"p.profile_for_other"},
  {key:"caste",group:"castes",column:"p.caste_id",other:"p.caste_other"},
  {key:"maritalStatus",group:"maritalStatuses",column:"p.marital_status_id",other:"p.marital_status_other"},
  {key:"motherTongue",group:"languages",column:"p.mother_tongue_id",other:"p.mother_tongue_other"},
  {key:"physicalStatus",group:"physicalStatuses",column:"p.physical_status_id"},
  {key:"rashi",group:"rashis",column:"p.rashi_id",other:"p.rashi_other"},
  {key:"nakshatra",group:"nakshatras",column:"p.nakshatra_id",other:"p.nakshatra_other"},
  {key:"education",group:"qualifications",column:"e.education_id",other:"e.education_other"},
  {key:"course",group:"courses",parent:"education",column:"e.course_id",other:"e.course_other"},
  {key:"employmentStatus",group:"employmentStatuses",column:"e.employment_status_id",other:"e.employment_status_other"},
  {key:"employmentSector",group:"employmentSectors",column:"e.employment_sector_id",other:"e.employment_sector_other"},
  {key:"annualIncome",group:"incomeRanges",column:"e.annual_income_id",other:"e.annual_income_other"},
  {key:"nativeState",group:"states",column:"p.native_state_id",other:"p.native_state_other"},
  {key:"nativeDistrict",group:"districts",parent:"nativeState",column:"p.native_district_id",other:"p.native_district_other"},
]);
const criteriaFields=new Set(["gender","ageMin","ageMax","heightMin","heightMax","subCommunity","currentCity","educationIds","educationIdsOther","courses","coursesOther","occupationIds","occupationIdsOther",
  ...SEARCH_MASTERS.flatMap(m=>[m.key,...(m.other?[m.key+"Other"]:[])])]);
function masterValue(v,field) {
  if (blank(v)) return null;
  if (Number.isSafeInteger(v)&&v>0&&v<=2147483647) return v;
  if (typeof v==="string"&&v.trim().length<=150&&!v.includes("\0")) return v.trim();
  throw invalid(field,"Select a master ID or exact option label.");
}
function searchText(value,field) {
  const text=textValue(value,field,150);
  // Prevent a punctuation-only term from normalizing into an empty match.
  if(text&&!/[\p{L}\p{N}]/u.test(text))throw invalid(field,"Enter a search term containing a letter or number.");
  return text;
}
const LIST_CRITERIA=[
  {key:"educationIds",group:"qualifications"},
  {key:"courses",group:"courses",parent:"education"},
  {key:"occupationIds",group:"occupations"},
];
export function parseCriteria(raw) {
  if (!object(raw)||unknown(raw,criteriaFields)) throw invalid("criteria","Unsupported search field.");
  const result={};
  // Accept valid legacy gender fields, but never apply or save them.
  if(!blank(raw.gender))masterValue(raw.gender,"gender");
  const unrestricted=v=>blank(v)||(typeof v==="string"&&/^any(?:\s*\/\s*not specified)?$/i.test(v.trim()));
  for (const k of ["ageMin","ageMax"]) if(!unrestricted(raw[k])) result[k]=integer(raw[k],k,18,120);
  if(result.ageMin!=null&&result.ageMax!=null&&result.ageMin>result.ageMax) throw invalid("ageMax","Maximum must be at least minimum.");
  for(const key of ["heightMin","heightMax",...SEARCH_MASTERS.map(m=>m.key)]) {
    const v=unrestricted(raw[key])?null:masterValue(raw[key],key);if(v!=null)result[key]=v;
  }
  for(const m of SEARCH_MASTERS) if(m.other&&!blank(raw[m.key+"Other"])) {
    if(result[m.key]==null)throw invalid(m.key+"Other","Select a corresponding option first.");
    result[m.key+"Other"]=searchText(raw[m.key+"Other"],m.key+"Other");
  }
  for(const key of ["subCommunity","currentCity"]){const value=searchText(raw[key],key);if(value)result[key]=value;}
  for(const m of SEARCH_MASTERS)if(m.parent&&result[m.key]!=null&&result[m.parent]==null)throw invalid(m.key,"Select the parent option first.");
  for(const list of LIST_CRITERIA){
    const ids=raw[list.key];
    if(ids!=null&&(!Array.isArray(ids)||ids.length>30||ids.some(id=>!Number.isSafeInteger(id)||id<=0||id>2147483647)||new Set(ids).size!==ids.length))
      throw invalid(list.key,"Select up to 30 distinct valid options.");
    if(ids?.length){
      if(list.parent&&result[list.parent]==null&&!result.educationIds?.length)throw invalid(list.key,"Select a qualification first.");
      if(list.key==="educationIds"&&result.education!=null)throw invalid(list.key,"Choose either one qualification or the qualification list.");
      if(list.key==="courses"&&result.course!=null)throw invalid(list.key,"Choose a single course or the course list, not both.");
      result[list.key]=ids;
      if(!blank(raw[list.key+"Other"]))result[list.key+"Other"]=searchText(raw[list.key+"Other"],list.key+"Other");
    }else if(!blank(raw[list.key+"Other"]))throw invalid(list.key+"Other","Select a corresponding option first.");
  }
  return result;
}
export function parseSearch(body) {
  if(!object(body)||unknown(body,new Set(["criteria","page","pageSize","save"]))) throw invalid("search","Expected criteria, page, pageSize, save.");
  if(body.save!==undefined&&typeof body.save!=="boolean")throw invalid("save","Use true or false.");
  return {criteria:parseCriteria(body.criteria??{}),...pagination({page:body.page,pageSize:body.pageSize}),save:body.save??true};
}
export async function resolveCriteria(db,criteria,lookup=findMaster) {
  // Persist canonical IDs, not mutable labels; return actual numeric heights
  // for SQL range filtering. A stored ID may be cleared if a master is inactive.
  const canonical={}, heights={};
  for(const key of ["ageMin","ageMax"])if(criteria[key]!=null){
    const row=await lookup(db,"ageOptions",String(criteria[key]),key);
    if(Number(row?.numeric_value)!==criteria[key]||row.requires_other)throw invalid(key,"Select an active age option.");
    canonical[key]=criteria[key];
  }
  for(const key of ["subCommunity","currentCity"])if(criteria[key]!=null)canonical[key]=criteria[key];
  for(const key of ["heightMin","heightMax"])if(criteria[key]!=null){
    const row=await lookup(db,"heightOptions",criteria[key],key);
    if(row?.numeric_value==null||row.requires_other)throw invalid(key,"Select a specific height range option.");
    canonical[key]=row.id;heights[key]=Number(row.numeric_value);
  }
  if(heights.heightMin!=null&&heights.heightMax!=null&&heights.heightMin>heights.heightMax)throw invalid("heightMax","Maximum must be at least minimum.");
  for(const m of SEARCH_MASTERS)if(criteria[m.key]!=null){
    const row=await lookup(db,m.group,criteria[m.key],m.key,canonical[m.parent]);
    canonical[m.key]=row.id;
    if(criteria[m.key+"Other"]!=null){
      if(!row.requires_other)throw invalid(m.key+"Other","Custom text requires the Other option.");
      canonical[m.key+"Other"]=criteria[m.key+"Other"];
    }
  }
  for(const list of LIST_CRITERIA)if(criteria[list.key]?.length){
    const rows=[];
    for(const id of criteria[list.key])rows.push(await lookup(db,list.group,id,list.key,list.parent==="education" ? (canonical.educationIds || canonical.education) : canonical[list.parent]));
    canonical[list.key]=rows.map(row=>row.id);
    if(criteria[list.key+"Other"]!=null){
      if(!rows.some(row=>row.requires_other))throw invalid(list.key+"Other","Custom text requires the Other option.");
      canonical[list.key+"Other"]=criteria[list.key+"Other"];
    }
  }
  return {canonical,heights};
}

// Editing mirrors Batch 6 biodata fields without registration credentials or
// OTP proofs. Reuse the same specifications, text/date helpers and master resolver.
const editFields=new Set(["languages","languagesOther"]);
for(const specs of Object.values(PROFILE_FIELDS))for(const f of specs){
  editFields.add(f.key);if(f.otherColumn)editFields.add(f.key+"Other");
}
export function parseEdit(raw,uploadCount=0,today=new Date()) {
  if(typeof raw!=="string")throw invalid("edit","Supply one JSON form field.");
  let body;try{body=JSON.parse(raw);}catch{throw invalid("edit","Invalid JSON.");}
  if(!object(body)||unknown(body,new Set(["revision","biodata","photoOrder","primaryPhotoIndex","consent"]))||
     !object(body.biodata)||unknown(body.biodata,editFields))throw invalid("edit","Unsupported field (contacts and credentials cannot be edited here).");
  const revision=positiveBigint(body.revision,"revision");
  if(body.consent!==true)throw invalid("consent","Confirm the declaration before submitting for review.");
  const v=body.biodata;
  if(v.languages!==undefined&&(!Array.isArray(v.languages)||v.languages.length>30))throw invalid("languages","Select up to 30 languages.");
  if(!blank(v.languagesOther)) textValue(v.languagesOther,"languagesOther",150);
  const fields={};
  for(const [table,specs] of Object.entries(PROFILE_FIELDS)){
    fields[table]={};
    for(const f of specs){
      const val=v[f.key];
      if(f.kind==="masterList"){
        if(val != null && (!Array.isArray(val) || val.length > 30 || val.some(id => !Number.isSafeInteger(id) || id <= 0))) throw invalid(f.key,"Select up to 30 valid database options.");
        if(!blank(v[f.key+"Other"])) textValue(v[f.key+"Other"],f.key+"Other",150);
      } else if(f.kind==="master"){
        if(masterValue(val,f.key)==null&&f.required)throw invalid(f.key,"Select an option.");
        if(f.otherColumn&&!blank(v[f.key+"Other"]))textValue(v[f.key+"Other"],f.key+"Other",150);
      }else if(f.kind==="text"){
        fields[table][f.column]=textValue(val,f.key,f.max,f.required,f.min);
      }else if(f.kind==="date"){
        const age=ageOn(val,today);if(age==null||age<18||age>120)throw invalid(f.key,"Enter a valid date of birth for an adult aged 18 to 120.");
        fields[table][f.column]=val;
      }else if(f.kind==="time"){
        if(val==="unknown")fields[table][f.column]=null;
        else if(typeof val!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(val))throw invalid(f.key,"Enter HH:mm or unknown.");
        else fields[table][f.column]=val;
      }else if(f.kind==="weight"){
        if(blank(val)||legacyMissingWeight(val))fields[table][f.column]=null;
        else{
          if(!["string","number"].includes(typeof val)||!/^\d{1,4}(\.\d{1,2})?$/.test(String(val).trim())||Number(val)<=0||Number(val)>9999)throw invalid(f.key,"Enter a positive weight with at most two decimal places.");
          fields[table][f.column]=Number(val);
        }
      }
    }
  }
  const order=body.photoOrder;
  if(!Number.isInteger(uploadCount)||uploadCount<0||uploadCount>3||!Array.isArray(order)||order.length<1||order.length>3)throw invalid("photoOrder","Keep one to three photos.");
  const primary=body.primaryPhotoIndex;
  if(!Number.isInteger(primary)||primary<0||primary>=order.length)throw invalid("primaryPhotoIndex","Select exactly one primary photo.");
  const seenIds=new Set(),seenUploads=new Set(),photoOrder=[];
  for(const item of order){
    if(!object(item)||Object.keys(item).length!==1)throw invalid("photoOrder","Each entry must contain photoId or uploadIndex.");
    if(Object.hasOwn(item,"photoId")){
      const id=positiveBigint(item.photoId,"photoId");
      if(seenIds.has(id))throw invalid("photoOrder","Duplicate retained photo.");
      seenIds.add(id);photoOrder.push({photoId:id});
    }else if(Object.hasOwn(item,"uploadIndex")){
      const i=item.uploadIndex;
      if(!Number.isInteger(i)||i<0||i>=uploadCount||seenUploads.has(i))throw invalid("photoOrder","Invalid or duplicate upload reference.");
      seenUploads.add(i);photoOrder.push({uploadIndex:i});
    }else throw invalid("photoOrder","Expected photoId or uploadIndex.");
  }
  if(seenUploads.size!==uploadCount)throw invalid("photoOrder","Reference every newly uploaded photo exactly once.");
  return {revision,values:v,fields,photoOrder,primaryPhotoIndex:primary,today};
}
