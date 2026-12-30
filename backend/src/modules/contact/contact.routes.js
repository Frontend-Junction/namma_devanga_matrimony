import { Router } from "express";
import { z } from "zod";
import pool from "../../config/database.js";
import { authConfig } from "../../config/auth.config.js";
import { AppError, sendSuccess } from "../../utils/apiResponse.js";
import { normalizeEmail, normalizeMobile } from "../../utils/contact.js";
import { hashRateLimitKey } from "../../utils/otp.js";
import { incrementLimit } from "../otp/otp.repository.js";
import { assertTrustedMutation } from "../auth/auth.cookies.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";
const input = z.object({
  fullName:z.string().trim().min(2).max(100), email:z.string().max(254).transform(normalizeEmail).pipe(z.email().max(254)),
  mobile:z.string().max(20).transform(normalizeMobile).pipe(z.string().regex(/^\+91[6-9][0-9]{9}$/)),
  enquiryType:z.enum(["registration","biodata","profile","verification","login","technical","feedback","other"]),
  message:z.string().trim().min(10).max(1000),consent:z.literal(true)
}).strict();
const publicContactRouter=Router(),adminContactRouter=Router();
const validId = v => typeof v==="string"&&/^[1-9]\d{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
async function limit(req,scope,subject,max,seconds){
  if(!await incrementLimit(pool,scope,hashRateLimitKey(authConfig.rateSecret,scope,String(subject)),seconds,max))throw new AppError("Too many requests. Try again later.",429,"CONTACT_RATE_LIMITED");
}
function trusted(req){assertTrustedMutation(req,authConfig);if(!req.is("application/json"))throw new AppError("Use application/json.",415,"INVALID_CONTACT_INPUT");}
const args=req=>[req.auth.userId,req.auth.sessionId,authConfig.environment,authConfig.adminMfaMode==="totp"];
async function guarded(sql,values){try{return await pool.query(sql,values);}catch(e){if(e.code==="NL002")throw new AppError("Administrator session required.",403,"FORBIDDEN");throw e;}}
publicContactRouter.post("/",async(req,res)=>{
  trusted(req);
  await limit(req,"contact-enquiry-ip",req.ip||req.socket.remoteAddress||"unknown",5,3600);
  const v=input.parse(req.body);
  await limit(req,"contact-enquiry-email",v.email,3,86400);
  const {rows}=await pool.query("SELECT namma_devanga_matrimony.submit_contact_enquiry($1,$2,$3,$4,$5)::text AS id",[v.fullName,v.email,v.mobile,v.enquiryType,v.message]);
  return sendSuccess(res,{status:201,message:"Enquiry received.",data:{enquiryId:rows[0].id}});
});
adminContactRouter.use(requireAuth,requireAdmin);
adminContactRouter.get("/",async(req,res)=>{
  await limit(req,"contact-admin-read",req.auth.userId,60,60);
  const {status,before,limit:raw="25"}=req.query;
  if(Object.keys(req.query).some(k=>!["status","before","limit"].includes(k))||
     (status!==undefined&&!["NEW","RESOLVED"].includes(status))||(before!==undefined&&!validId(before))||
     typeof raw!=="string"||!/^\d{1,2}$/.test(raw)||Number(raw)<1||Number(raw)>50)throw new AppError("Invalid list parameters.",400,"INVALID_CONTACT_INPUT");
  const n=Number(raw),{rows}=await guarded("SELECT * FROM namma_devanga_matrimony.list_contact_enquiries($1,$2,$3,$4,$5,$6,$7)",[...args(req),status??null,before??null,n+1]);
  const items=rows.slice(0,n).map(r=>({enquiryId:String(r.enquiry_id),fullName:r.full_name,email:r.email,mobile:r.mobile,enquiryType:r.enquiry_type,message:r.message,createdAt:r.consent_at,status:r.status,resolvedAt:r.resolved_at}));
  return sendSuccess(res,{data:{items,nextCursor:rows.length>n?items.at(-1).enquiryId:null}});
});
adminContactRouter.patch("/:id/resolve",async(req,res)=>{
  trusted(req);
  if(!validId(req.params.id)||!req.body||Array.isArray(req.body)||Object.keys(req.body).length)throw new AppError("Invalid enquiry action.",400,"INVALID_CONTACT_INPUT");
  await limit(req,"contact-admin-write",req.auth.userId,20,60);
  const {rows}=await guarded("SELECT namma_devanga_matrimony.resolve_contact_enquiry($1,$2,$3,$4,$5) AS updated",[...args(req),req.params.id]);
  if(!rows[0].updated)throw new AppError("Enquiry already resolved or not found.",409,"CONTACT_CONFLICT");
  return sendSuccess(res,{message:"Enquiry resolved.",data:{status:"RESOLVED"}});
});
export { publicContactRouter, adminContactRouter };
