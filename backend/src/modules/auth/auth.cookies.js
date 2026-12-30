import { AppError } from "../../utils/apiResponse.js";
const PATH="/api/v1/auth";

export function assertTrustedMutation(req,config){
  // A custom header cannot be sent by cross-origin HTML forms; the existing
  // strict CORS allowlist handles browser preflight. Reject any other Origin.
  const origin=req.get("Origin");
  if(req.get("X-NDM-Client")!=="web" || (origin && origin!==config.frontendUrl) ||
     req.get("Sec-Fetch-Site")==="cross-site"){
    throw new AppError("Untrusted authentication request.",403,"UNTRUSTED_ORIGIN");
  }
}
function options(config){
  return {httpOnly:true,secure:config.environment==="production",sameSite:"strict",path:PATH};
}
export function readRefreshCookie(req,config){
  const key=config.refreshCookieName;
  const values=(req.get("Cookie")??"").split(";").map(s=>s.trim())
    .filter(s=>s.startsWith(key+"=")).map(s=>s.slice(key.length+1));
  if(values.length!==1 || !/^[A-Za-z0-9_-]{43}$/.test(values[0])) return null;
  return values[0];
}
export function setRefreshCookie(res,config,token,expiresAt,role="MEMBER"){
  // Member cookie lives for the browser session, with server-side absolute
  // expiry still enforced. Admin cookie retains its original short lifetime.
  const cookieOptions=options(config);
  if(role==="ADMIN")cookieOptions.maxAge=Math.max(0,new Date(expiresAt).getTime()-Date.now());
  res.cookie(config.refreshCookieName,token,cookieOptions);
}
export function clearRefreshCookie(res,config){
  res.clearCookie(config.refreshCookieName,options(config));
}
