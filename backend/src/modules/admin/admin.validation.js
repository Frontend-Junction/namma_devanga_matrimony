import { AppError } from "../../utils/apiResponse.js";
const invalid=message=>new AppError(message,400,"INVALID_ADMIN_INPUT");

export function parseMatrimonyId(value){
  if(typeof value!=="string"||!/^NDM\d{8,19}$/.test(value.toUpperCase())) throw invalid("Enter a valid Matrimony ID.");
  return value.toUpperCase();
}
export function parsePhotoId(value){
  if(typeof value!=="string"||!/^[1-9]\d{0,18}$/.test(value)||BigInt(value)>9223372036854775807n)throw invalid("Invalid photo ID.");
  return value;
}
export function parseList(query){
  if(Object.keys(query).some(k=>!["status","page","pageSize","matrimonyId"].includes(k)))throw invalid("Invalid list parameters.");
  const status=query.status??"PENDING";
  if(!["PENDING","APPROVED","REJECTED","ALL"].includes(status))throw invalid("Invalid approval status.");
  function integer(value,fallback,max){
    const v=value??String(fallback);
    if(typeof v!=="string"||!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v))||Number(v)<1||Number(v)>max)throw invalid("Invalid pagination.");
    return Number(v);
  }
  return {status,page:integer(query.page,1,100000),pageSize:integer(query.pageSize,20,50),
    matrimonyId:query.matrimonyId===undefined?null:parseMatrimonyId(query.matrimonyId)};
}
export function parseReview(body){
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["decision","reason"].includes(k))||
     !["APPROVED","REJECTED"].includes(body.decision))throw invalid("Decision must be APPROVED or REJECTED.");
  if(body.reason!=null&&(typeof body.reason!=="string"||body.reason.includes("\0")||body.reason.trim().length>500))throw invalid("Review reason must be at most 500 characters.");
  const reason=body.reason?.trim()||null;
  if(body.decision==="REJECTED"&&!reason)throw invalid("A rejection reason is required.");
  return {decision:body.decision,reason};
}
