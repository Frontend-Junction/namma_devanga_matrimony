import { Router } from "express";
import multer from "multer";
import pool from "../../config/database.js";
import { authConfig } from "../../config/auth.config.js";
import { requireAuth,requireMember } from "../../middleware/auth.middleware.js";
import { assertTrustedMutation,clearRefreshCookie } from "../auth/auth.cookies.js";
import { hashRateLimitKey } from "../../utils/otp.js";
import { incrementLimit } from "../otp/otp.repository.js";
import { MAX_PHOTO_BYTES } from "../biodata/biodata.validation.js";
import { normalizePhotos } from "../biodata/biodata.photos.js";
import { AppError,sendSuccess } from "../../utils/apiResponse.js";
import { parseCriteria,parseEdit,parseSearch,pagination,matrimonyId,positiveBigint } from "./member.validation.js";
import { createMemberService } from "./member.service.js";
import socialRoutes from "../social/social.routes.js";
import membershipRoutes from "../membership/membership.routes.js";

const router=Router(),service=createMemberService({pool,environment:authConfig.environment});
const upload=multer({storage:multer.memoryStorage(),limits:{files:3,fileSize:MAX_PHOTO_BYTES+1,fields:1,
  fieldSize:64*1024,fieldNameSize:32,fieldNestingDepth:0,fieldArrayIndexLimit:0,parts:5,headerPairs:50}}).array("photos",3);
let activeEdits=0;
router.use(requireAuth,requireMember);
router.use(socialRoutes); // Batch 9; same authenticated member boundary.
router.use(membershipRoutes); // Batch 10 revised; contact access only.
async function limit(req,scope,max,seconds=60){
  if(!await incrementLimit(pool,scope,hashRateLimitKey(authConfig.rateSecret,scope,String(req.auth.userId)),seconds,max))
    throw new AppError("Too many requests. Try again later.",429,"MEMBER_RATE_LIMITED");
}
function json(req){
  assertTrustedMutation(req,authConfig);
  if(!req.is("application/json"))throw new AppError("Use application/json.",415,"UNSUPPORTED_MEDIA_TYPE");
}
function readPhoto(res,photo){
  if(!["image/jpeg","image/png"].includes(photo.mime_type))throw new Error("Unexpected stored image type.");
  res.set("Content-Type",photo.mime_type);res.set("Content-Disposition","inline");res.set("Cache-Control","no-store");
  return res.send(photo.image_data);
}
async function receive(req,res){
  return new Promise((resolve,reject)=>upload(req,res,error=>{
    if(!error)return resolve();
    const tooLarge=error instanceof multer.MulterError&&["LIMIT_FILE_SIZE","LIMIT_FIELD_VALUE"].includes(error.code);
    reject(new AppError("Use one edit JSON field and up to three JPG, JPEG or PNG uploads (5 MB each).",tooLarge?413:400,"INVALID_UPLOAD"));
  }));
}
router.get("/me/profile",async(req,res)=>{
  await limit(req,"member-read",180);
  return sendSuccess(res,{message:"Your profile retrieved.",data:await service.getOwn(req.auth)});
});
router.get("/me/photos/:photoId",async(req,res)=>{
  await limit(req,"member-photo",180);
  return readPhoto(res,await service.ownPhoto(req.auth,positiveBigint(req.params.photoId,"photoId")));
});
router.put("/me/profile",async(req,res)=>{
  assertTrustedMutation(req,authConfig);
  if(!req.is("multipart/form-data"))throw new AppError("Use multipart/form-data.",415,"UNSUPPORTED_MEDIA_TYPE");
  if(Number(req.get("Content-Length")||0)>16*1024*1024)throw new AppError("Edit payload is too large.",413,"PAYLOAD_TOO_LARGE");
  if(activeEdits>=2)throw new AppError("Profile editing is busy. Please retry.",503,"MEMBER_EDIT_BUSY");
  activeEdits++;
  try{
    await limit(req,"member-profile-edit",10,3600);
    await receive(req,res);
    if(req.aborted||res.destroyed)return;
    if(Object.keys(req.body??{}).length!==1||typeof req.body.edit!=="string")throw new AppError("Supply a single edit JSON form field.",400,"INVALID_UPLOAD");
    const files=req.files??[],input=parseEdit(req.body.edit,files.length);
    const photos=files.length?await normalizePhotos(files):[];
    if(req.aborted||res.destroyed)return;
    const result=await service.edit(req.auth,input,photos);
    clearRefreshCookie(res,authConfig);
    return sendSuccess(res,{message:"Profile updated successfully. It is pending administrator review. Sign in again after approval.",data:result});
  }finally{activeEdits--;}
});
router.get("/profiles",async(req,res)=>{
  await limit(req,"member-search",40);
  return sendSuccess(res,{message:"Profiles retrieved.",data:await service.browse(req.auth,pagination(req.query))});
});
router.post("/search",async(req,res)=>{
  json(req);await limit(req,"member-search",40);
  return sendSuccess(res,{message:"Search completed.",data:await service.search(req.auth,parseSearch(req.body))});
});
router.get("/profiles/:matrimonyId/photos/:photoId",async(req,res)=>{
  await limit(req,"member-photo",180);
  return readPhoto(res,await service.photo(req.auth,matrimonyId(req.params.matrimonyId),positiveBigint(req.params.photoId,"photoId")));
});
router.get("/profiles/:matrimonyId",async(req,res)=>{
  await limit(req,"member-read",180);
  return sendSuccess(res,{message:"Profile retrieved.",data:await service.detail(req.auth,matrimonyId(req.params.matrimonyId))});
});
router.get("/me/saved-search",async(req,res)=>{
  await limit(req,"member-read",180);
  return sendSuccess(res,{message:"Saved search retrieved.",data:await service.getSaved(req.auth)});
});
router.put("/me/saved-search",async(req,res)=>{
  json(req);await limit(req,"member-save-search",40);
  if(!req.body||typeof req.body!=="object"||Array.isArray(req.body)||Object.keys(req.body).length!==1||!Object.hasOwn(req.body,"criteria"))
    throw new AppError("Supply only the criteria object.",400,"INVALID_MEMBER_INPUT");
  return sendSuccess(res,{message:"Search preferences saved.",data:await service.save(req.auth,parseCriteria(req.body.criteria))});
});
router.delete("/me/saved-search",async(req,res)=>{
  assertTrustedMutation(req,authConfig);await limit(req,"member-save-search",40);
  return sendSuccess(res,{message:"Saved search cleared.",data:await service.clear(req.auth)});
});
export default router;
