import { Router } from "express";
import pool from "../../config/database.js";
import { authConfig } from "../../config/auth.config.js";
import { assertTrustedMutation } from "../auth/auth.cookies.js";
import { hashRateLimitKey } from "../../utils/otp.js";
import { incrementLimit } from "../otp/otp.repository.js";
import { pagination,matrimonyId } from "../members/member.validation.js";
import { AppError,sendSuccess } from "../../utils/apiResponse.js";
import { createMembershipService } from "./membership.service.js";
import { paymentConfig } from "../../config/payment.config.js";
import { createPaymentService } from "../payments/payment.service.js";

// Mounted after requireAuth, requireMember.
const router=Router(),service=createMembershipService({pool,environment:authConfig.environment});
const payments=createPaymentService({pool,config:paymentConfig});
async function limit(req,scope="member-membership-read",max=60){
  if(!await incrementLimit(pool,scope,hashRateLimitKey(authConfig.rateSecret,scope,String(req.auth.userId)),60,max))
    throw new AppError("Too many requests. Try again later.",429,"MEMBER_RATE_LIMITED");
}
function noQuery(req){
  if(Object.keys(req.query).length)throw new AppError("Unsupported query parameters.",400,"INVALID_MEMBER_INPUT");
}
router.get("/membership/plans",async(req,res)=>{
  noQuery(req);await limit(req);
  const data=await service.plans(req.auth), options=await payments.options(req.auth);
  return sendSuccess(res,{message:"Membership plans retrieved.",data:{...data,purchaseAvailable:options.purchaseAvailable,
    plans:data.plans.map(p=>({...p,purchaseAvailable:options.purchaseAvailable&&p.priceConfigured&&
      (paymentConfig.mode!=="live"||p.pricePaise<=paymentConfig.liveMaxPaise)}))}});
});
router.get("/membership",async(req,res)=>{
  noQuery(req);await limit(req);
  const data=await service.current(req.auth);
  const options=data.status==="FREE"?await payments.options(req.auth):{purchaseAvailable:false};
  return sendSuccess(res,{message:"Membership retrieved.",data:{...data,purchaseAvailable:options.purchaseAvailable}});
});
router.get("/membership/history",async(req,res)=>{
  await limit(req);
  return sendSuccess(res,{message:"Membership history retrieved.",data:await service.history(req.auth,pagination(req.query))});
});
router.post("/profiles/:matrimonyId/contact",async(req,res)=>{
  assertTrustedMutation(req,authConfig);noQuery(req);
  if(req.body!==undefined&&(!req.body||typeof req.body!=="object"||Array.isArray(req.body)||Object.keys(req.body).length))
    throw new AppError("No request body fields are accepted.",400,"INVALID_MEMBER_INPUT");
  await limit(req,"member-contact-unlock",20);
  res.set("Cache-Control","no-store");
  return sendSuccess(res,{message:"Contact retrieved.",data:await service.unlock(req.auth,matrimonyId(req.params.matrimonyId))});
});
router.put("/membership/contact-sharing",async(req,res)=>{
  assertTrustedMutation(req,authConfig);noQuery(req);
  if(!req.is("application/json")||!req.body||typeof req.body!=="object"||Array.isArray(req.body)||
    Object.keys(req.body).length!==1||typeof req.body.enabled!=="boolean")
    throw new AppError("Supply only a boolean enabled value.",400,"INVALID_MEMBER_INPUT");
  await limit(req,"member-contact-sharing",10);
  return sendSuccess(res,{message:"Contact sharing updated.",data:await service.sharing(req.auth,req.body.enabled)});
});
// No public write of plans, payment status, or subscription activation.
export default router;
