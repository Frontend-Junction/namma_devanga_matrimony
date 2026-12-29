import { Router } from "express";
import { authConfig } from "../../config/auth.config.js";
import { authService } from "./auth.instance.js";
import { AppError,sendSuccess } from "../../utils/apiResponse.js";
import { requireAuth,bearer } from "../../middleware/auth.middleware.js";
import { parseLogin } from "./auth.validation.js";
import { assertTrustedMutation,readRefreshCookie,setRefreshCookie,clearRefreshCookie } from "./auth.cookies.js";

const router=Router();
const ip=req=>req.ip||req.socket.remoteAddress||"unknown";
function respond(res,result,message){
  const {refreshToken,...data}=result;
  setRefreshCookie(res,authConfig,refreshToken,data.sessionExpiresAt);
  return sendSuccess(res,{message,data});
}
function login(role){
  return async(req,res)=>{
    assertTrustedMutation(req,authConfig);
    if(!req.is("application/json")) throw new AppError("Use application/json.",415,"UNSUPPORTED_MEDIA_TYPE");
    const input=parseLogin(req.body,role,authConfig.adminMfaMode);
    const result=await authService.login({...input,role,ip:ip(req)});
    return respond(res,result,"Signed in successfully.");
  };
}
router.post("/login",login("MEMBER"));
router.post("/admin/login",login("ADMIN"));
router.post("/refresh",async(req,res)=>{
  assertTrustedMutation(req,authConfig);
  try{
    return respond(res,await authService.refresh(readRefreshCookie(req,authConfig),ip(req)),"Session refreshed.");
  }catch(error){
    if(error?.status===401) clearRefreshCookie(res,authConfig);
    throw error;
  }
});
router.get("/me",requireAuth,(req,res)=>sendSuccess(res,{message:"Authenticated member or administrator.",data:req.auth.user}));
router.post("/logout",async(req,res)=>{
  assertTrustedMutation(req,authConfig);
  await authService.logout({accessToken:bearer(req),refreshToken:readRefreshCookie(req,authConfig),ip:ip(req)});
  clearRefreshCookie(res,authConfig);
  return sendSuccess(res,{message:"Signed out successfully."});
});
export default router;
