import { AppError } from "../../utils/apiResponse.js";
import { pagination,matrimonyId,positiveBigint } from "../members/member.validation.js";

const bad=msg=>new AppError(msg,400,"INVALID_SOCIAL_INPUT");
const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
export { pagination,matrimonyId,positiveBigint };
export function parseTarget(body){
  if(!record(body)||Object.keys(body).length!==1||!Object.hasOwn(body,"matrimonyId"))throw bad("Supply only matrimonyId.");
  return matrimonyId(body.matrimonyId);
}
export function parseAction(body){
  if(!record(body)||Object.keys(body).length!==1||!Object.hasOwn(body,"action")||
     !["ACCEPT","REJECT","WITHDRAW"].includes(body.action))throw bad("Use action ACCEPT, REJECT or WITHDRAW.");
  return body.action;
}
export function parseInterestList(query={},direction){
  if(!record(query)||Object.keys(query).some(k=>!["page","pageSize","status"].includes(k)))throw bad("Unsupported interests query.");
  if(!["sent","received"].includes(direction))throw bad("Invalid direction.");
  const status=query.status??"ALL";
  if(!["ALL","PENDING","ACCEPTED","REJECTED","WITHDRAWN"].includes(status))throw bad("Invalid interest status.");
  return {...pagination({page:query.page,pageSize:query.pageSize}),direction,status};
}
export function parseRelationships(query){
  if(!record(query)||Object.keys(query).length!==1||typeof query.ids!=="string"||query.ids.length>1200)throw bad("Supply comma-separated Matrimony IDs.");
  const ids=query.ids.split(",");
  if(ids.length<1||ids.length>50)throw bad("Supply 1 to 50 Matrimony IDs.");
  return [...new Set(ids.map(matrimonyId))];
}
