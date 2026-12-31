import { Router } from "express";
import pool from "../../config/database.js";
import { authConfig } from "../../config/auth.config.js";
import { requireAuth,requireAdmin } from "../../middleware/auth.middleware.js";
import { AppError,sendSuccess } from "../../utils/apiResponse.js";
import { parseList,parseMatrimonyId,parsePhotoId,parseReview } from "./admin.validation.js";
import { listProfiles,getProfileDetail,getProfilePhoto } from "./admin.repository.js";
import { assertTrustedMutation } from "../auth/auth.cookies.js";
import { withTransaction } from "../../utils/transaction.js";
import { hashRateLimitKey } from "../../utils/otp.js";
import { incrementLimit } from "../otp/otp.repository.js";
import { reviewProfile } from "./admin.service.js";

const router=Router();
// No administrator routes are reachable without current JWT + session + admin role.
router.use(requireAuth,requireAdmin);
router.use(async(req,res,next)=>{
  res.set("Cache-Control","no-store");
  const read=["GET","HEAD"].includes(req.method),scope=read?"admin-profile-read":"admin-profile-write";
  if(!await incrementLimit(pool,scope,hashRateLimitKey(authConfig.rateSecret,scope,String(req.auth.userId)),60,read?180:30))
    throw new AppError("Too many requests. Try again later.",429,"ADMIN_RATE_LIMITED");
  next();
});
async function readProfile(work){
 return withTransaction(pool,async db=>{
  await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY");
  await db.query("SET LOCAL statement_timeout = '5s'");
  return work(db);
 });
}
router.get("/profiles",async(req,res)=>{
  return sendSuccess(res,{message:"Profiles retrieved.",data:await readProfile(db=>listProfiles(db,parseList(req.query)))});
});
router.get("/profiles/:matrimonyId",async(req,res)=>{
  const data=await readProfile(db=>getProfileDetail(db,parseMatrimonyId(req.params.matrimonyId)));
  if(!data)throw new AppError("Profile not found.",404,"PROFILE_NOT_FOUND");
  return sendSuccess(res,{message:"Profile retrieved for review.",data});
});
router.get("/profiles/:matrimonyId/photos/:photoId",async(req,res)=>{
  const photo=await readProfile(db=>getProfilePhoto(db,parseMatrimonyId(req.params.matrimonyId),parsePhotoId(req.params.photoId)));
  if(!photo)throw new AppError("Photo not found.",404,"PHOTO_NOT_FOUND");
  if(!["image/jpeg","image/png"].includes(photo.mime_type))throw new Error("Unexpected stored image type.");
  res.set("Content-Type",photo.mime_type);
  res.set("Content-Disposition","inline");
  res.set("Cache-Control","no-store");
  return res.send(photo.image_data);
});
router.patch("/profiles/:matrimonyId/review",async(req,res)=>{
  assertTrustedMutation(req,authConfig);
  if(Object.keys(req.query).length)throw new AppError("Invalid review request.",400,"INVALID_ADMIN_INPUT");
  if(!req.is("application/json"))throw new AppError("Use application/json.",415,"UNSUPPORTED_MEDIA_TYPE");
  const result=await reviewProfile({pool,auth:req.auth,environment:authConfig.environment,adminMfaRequired:authConfig.adminMfaMode==="totp",
    matrimonyId:parseMatrimonyId(req.params.matrimonyId),...parseReview(req.body)});
  return sendSuccess(res,{message:result.approvalStatus==="APPROVED"?"Profile approved.":"Profile rejected.",data:result});
});
export default router;
