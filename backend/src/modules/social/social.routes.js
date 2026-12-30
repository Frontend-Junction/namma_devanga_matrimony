import { Router } from "express";
import pool from "../../config/database.js";
import { authConfig } from "../../config/auth.config.js";
import { assertTrustedMutation } from "../auth/auth.cookies.js";
import { hashRateLimitKey } from "../../utils/otp.js";
import { incrementLimit } from "../otp/otp.repository.js";
import { AppError,sendSuccess } from "../../utils/apiResponse.js";
import { pagination,matrimonyId,positiveBigint,parseTarget,parseAction,parseInterestList,parseRelationships } from "./social.validation.js";
import { createSocialService } from "./social.service.js";

// Mounted ONLY after existing requireAuth and requireMember in member.routes.
const router=Router(),service=createSocialService({pool,environment:authConfig.environment});
async function limit(req,scope,max,seconds=60){
 if(!await incrementLimit(pool,scope,hashRateLimitKey(authConfig.rateSecret,scope,String(req.auth.userId)),seconds,max))
   throw new AppError("Too many requests. Try again later.",429,"MEMBER_RATE_LIMITED");
}
function mutation(req,needsJson=false){
 assertTrustedMutation(req,authConfig);
 if(needsJson&&!req.is("application/json"))throw new AppError("Use application/json.",415,"UNSUPPORTED_MEDIA_TYPE");
}
router.get("/matches",async(req,res)=>{
 await limit(req,"member-matches",40);
 return sendSuccess(res,{message:"Matching profiles retrieved.",data:await service.matches(req.auth,pagination(req.query))});
});
router.get("/favorites",async(req,res)=>{
 await limit(req,"member-social-read",90);
 return sendSuccess(res,{message:"Favorites retrieved.",data:await service.favorites(req.auth,pagination(req.query))});
});
router.put("/favorites/:matrimonyId",async(req,res)=>{
 mutation(req);await limit(req,"member-favorite-write",40);
 return sendSuccess(res,{message:"Favorite saved.",data:await service.favorite(req.auth,matrimonyId(req.params.matrimonyId),true)});
});
router.delete("/favorites/:matrimonyId",async(req,res)=>{
 mutation(req);await limit(req,"member-favorite-write",40);
 return sendSuccess(res,{message:"Favorite removed.",data:await service.favorite(req.auth,matrimonyId(req.params.matrimonyId),false)});
});
router.get("/relationships",async(req,res)=>{
 await limit(req,"member-social-read",90);
 return sendSuccess(res,{message:"Member relationships retrieved.",data:await service.relationships(req.auth,parseRelationships(req.query))});
});
router.get("/interests/:direction",async(req,res)=>{
 await limit(req,"member-social-read",90);
 return sendSuccess(res,{message:"Interests retrieved.",data:await service.interests(req.auth,parseInterestList(req.query,req.params.direction))});
});
router.post("/interests",async(req,res)=>{
 mutation(req,true);
 const id=parseTarget(req.body);
 // Short-window anti-abuse protection only; no daily or membership allowance.
 await limit(req,"member-interest-send-burst",20,60);
 const data=await service.send(req.auth,id);
 return sendSuccess(res,{status:data.changed?201:200,message:data.changed?"Interest sent.":"Interest already sent.",data});
});
router.patch("/interests/:interestId",async(req,res)=>{
 mutation(req,true);
 await limit(req,"member-interest-action",40);
 return sendSuccess(res,{message:"Interest updated.",data:await service.respond(req.auth,positiveBigint(req.params.interestId,"interestId"),parseAction(req.body))});
});
export default router;
