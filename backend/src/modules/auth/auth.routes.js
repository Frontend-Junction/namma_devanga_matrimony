import { Router } from "express";
import { authConfig } from "../../config/auth.config.js";
import { authService } from "./auth.instance.js";
import { AppError,sendSuccess } from "../../utils/apiResponse.js";
import { requireAuth,bearer } from "../../middleware/auth.middleware.js";
import { parseLogin } from "./auth.validation.js";
import { recoveryService } from "./passwordRecovery.instance.js";
import { assertTrustedMutation,readRefreshCookie,setRefreshCookie,clearRefreshCookie } from "./auth.cookies.js";

const router=Router();
const ip=req=>req.ip||req.socket.remoteAddress||"unknown";
function respond(res,result,message){
  const {refreshToken,...data}=result;
  setRefreshCookie(res,authConfig,refreshToken,data.sessionExpiresAt,data.user.role);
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
// Expose only the configured authentication requirement, never account data or secrets.
router.get("/admin/login-policy",(req,res)=>{
  assertTrustedMutation(req,authConfig);
  return sendSuccess(res,{data:{requiresTotp:authConfig.adminMfaMode==="totp"}});
});
router.post("/forgot-password",async(req,res)=>{
  assertTrustedMutation(req,authConfig);
  if(!req.is("application/json"))throw new AppError("Use application/json.",400,"INVALID_RESET_INPUT");
  await recoveryService.request(req.body,ip(req));
  return sendSuccess(res,{message:"If an eligible account exists, reset instructions will be sent."});
});
router.post("/reset-password",async(req,res)=>{
  assertTrustedMutation(req,authConfig);
  if(!req.is("application/json"))throw new AppError("Use application/json.",400,"INVALID_RESET_INPUT");
  await recoveryService.confirm(req.body,ip(req));
  clearRefreshCookie(res,authConfig);
  return sendSuccess(res,{message:"Password updated. Please sign in again."});
});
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
