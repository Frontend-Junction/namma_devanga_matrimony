import {AppError} from "../../utils/apiResponse.js";

export const PLAN_CODES=Object.freeze(["THREE_MONTHS","SIX_MONTHS","ONE_YEAR","UNTIL_MARRIED"]);
const bad=()=>{throw new AppError("Invalid operations input.",400,"INVALID_OPERATIONS_INPUT");};
const plain=o=>o!==null&&typeof o==="object"&&!Array.isArray(o);
function fields(o,keys,{optional=[]}={}){
 if(!plain(o)||Object.keys(o).some(k=>!keys.includes(k))||keys.some(k=>!optional.includes(k)&&!Object.hasOwn(o,k)))bad();
 return o;
}
function choice(x,values){if(!values.includes(x))bad();return x;}
function string(x,min,max,{trim=true}={}){
 if(typeof x!=="string"||/[\x00-\x1f\x7f]/.test(x))bad();
 const s=trim?x.trim():x;
 if(s.length<min||s.length>max)bad();
 return s;
}
function integer(x,min,max){if(!Number.isSafeInteger(x)||x<min||x>max)bad();return x;}
function bool(x){if(typeof x!=="boolean")bad();return x;}
export function id(x){
 if(typeof x!=="string"||! /^[1-9][0-9]{0,18}$/.test(x)||BigInt(x)>9223372036854775807n)bad();
 return x;
}
export function orderId(x){if(typeof x!=="string"||! /^ndm_[a-f0-9]{32}$/.test(x))bad();return x;}
export function matrimonyId(x){if(typeof x!=="string"||! /^NDM[0-9]{8,19}$/.test(x))bad();return x;}
export function noQuery(q){if(!plain(q)||Object.keys(q).length)bad();}
export function inrToPaise(value){
 if(value===null)return null;
 // Text decimal from React; no floating point multiplication or coercion.
 if(typeof value!=="string"||! /^(?:0|[1-9][0-9]{0,7})(?:\.[0-9]{1,2})?$/.test(value))bad();
 const [whole,decimal=""]=value.split(".");
 const n=Number(whole)*100+Number(decimal.padEnd(2,"0"));
 return integer(n,1,1000000000);
}
export function parsePlan(codeValue,b){
 choice(codeValue,PLAN_CODES);
 const keys=["expectedVersion","displayName","priceInr","validityType","durationMonths","contactLimit","relationshipManager","description","badgeText","isPublished","sortOrder"];
 fields(b,keys);
 const validityType=choice(b.validityType,["MONTHS","UNTIL_MARRIED"]);
 const durationMonths=validityType==="MONTHS"?integer(b.durationMonths,1,120):(b.durationMonths===null?null:bad());
 const pricePaise=inrToPaise(b.priceInr);
 const published=bool(b.isPublished);if(published&&pricePaise===null)bad();
 fields(b.description,["intro","highlights"]);
 if(!Array.isArray(b.description.highlights)||b.description.highlights.length>12)bad();
 const description={intro:string(b.description.intro,0,1000),highlights:b.description.highlights.map(x=>string(x,1,300))};
 if(Buffer.byteLength(JSON.stringify(description),"utf8")>11000)bad();
 return {planCode:codeValue,expectedVersion:id(b.expectedVersion),displayName:string(b.displayName,1,100),pricePaise,
  validityType,durationMonths,contactLimit:integer(b.contactLimit,0,100000),relationshipManager:bool(b.relationshipManager),
  description,badgeText:b.badgeText===null?null:string(b.badgeText,0,60),isPublished:published,sortOrder:integer(b.sortOrder,0,10000)};
}
function page(q,extra=[],cursor=id){
 fields(q,["limit","before",...extra],{optional:["limit","before",...extra]});
 let limit=25;
 if(q.limit!==undefined){if(typeof q.limit!=="string"||! /^[1-9][0-9]{0,2}$/.test(q.limit))bad();limit=integer(Number(q.limit),1,100);}
 return {limit,before:q.before===undefined?null:cursor(q.before)};
}
export function parseSubscriptions(q){
 const result=page(q,["status","matrimonyId"]);
 return {...result,status:q.status===undefined?null:choice(q.status,["ACTIVE","EXPIRED","CANCELLED","SCHEDULED"]),
  matrimonyId:q.matrimonyId===undefined?null:matrimonyId(q.matrimonyId)};
}
export function parseOrders(q){
 const result=page(q,["status","matrimonyId"],orderId);
 return {...result,status:q.status===undefined?null:choice(q.status,["QUEUED","PENDING","EXPIRED","PAID","REVIEW","REFUNDED"]),
  matrimonyId:q.matrimonyId===undefined?null:matrimonyId(q.matrimonyId)};
}
export function parseClosures(q){const result=page(q,["status"]);return {...result,status:q.status===undefined?null:choice(q.status,["PENDING","APPROVED","REJECTED"])};}
export const parseAudit=q=>page(q);
export function parseClosure(body){
 fields(body,["reason","confirmClosure"]);
 if(body.confirmClosure!==true)bad();
 return {reason:choice(body.reason,["MARRIED","STOP_SEARCH"])};
}
export function parseClosureReview(body){
 fields(body,["decision","note"]);return {decision:choice(body.decision,["APPROVED","REJECTED"]),note:string(body.note,1,300)};
}

export function parseMemberStatus(body){
 fields(body,["expectedStatus","status","reason"]);
 const expectedStatus=choice(body.expectedStatus,["ACTIVE","SUSPENDED"]),status=choice(body.status,["ACTIVE","SUSPENDED"]);
 if(expectedStatus===status)bad();
 return {expectedStatus,status,reason:string(body.reason,1,300)};
}
