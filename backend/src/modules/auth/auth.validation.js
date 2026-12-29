import { AppError } from "../../utils/apiResponse.js";
import { normalizeEmail } from "../../utils/contact.js";

export function validEmail(value) {
  const email=normalizeEmail(value);
  return email.length<=254 && /^[^\s@,;<>"\x00]+@[^\s@,;<>"\x00]+\.[^\s@,;<>"\x00]+$/.test(email)?email:null;
}
export function parseLogin(body,role,adminMfaMode="totp") {
  const requiresTotp=role==="ADMIN"&&adminMfaMode==="totp";
  const allowed=requiresTotp?["email","password","totp"]:["email","password"];
  if (!body || typeof body!=="object" || Array.isArray(body) ||
      Object.keys(body).some(k=>!allowed.includes(k))) {
    throw new AppError("Provide the required login fields.",400,"INVALID_LOGIN_INPUT");
  }
  const email=validEmail(body.email);
  if (!email || typeof body.password!=="string" || !body.password.length ||
    Buffer.byteLength(body.password,"utf8")>128 || body.password.includes("\0") ||
    (requiresTotp && (typeof body.totp!=="string" || !/^\d{6}$/.test(body.totp)))) {
    throw new AppError("Enter a valid email, password"+(requiresTotp?" and 6-digit authenticator code.":"."),400,"INVALID_LOGIN_INPUT");
  }
  return {email,password:body.password,...(requiresTotp?{totp:body.totp}:{})};
}
