import { AppError } from "../utils/apiResponse.js";
import { authService } from "../modules/auth/auth.instance.js";

export function bearer(req) {
  return /^Bearer ([A-Za-z0-9_.-]{1,2048})$/.exec(req.get("Authorization")??"")?.[1]??null;
}
export async function requireAuth(req,res,next){
  const token=bearer(req);
  if(!token) throw new AppError("Sign in to access this resource.",401,"AUTH_REQUIRED");
  req.auth=await authService.authenticate(token);
  next();
}
export function requireRole(role) {
  return (req,res,next)=>{
    if(req.auth?.role!==role) throw new AppError("You do not have permission to access this resource.",403,"FORBIDDEN");
    next();
  };
}
export const requireAdmin=requireRole("ADMIN");
export const requireMember=requireRole("MEMBER");
