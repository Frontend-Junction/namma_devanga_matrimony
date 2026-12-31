import { randomUUID,randomBytes,createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { AppError } from "../../utils/apiResponse.js";
import { validEmail } from "./auth.validation.js";
import { hashRateLimitKey } from "../../utils/otp.js";
import { incrementLimit } from "../otp/otp.repository.js";
import { hashPassword } from "../../utils/password.js";
import { MIN_PASSWORD_LENGTH } from "../biodata/biodata.validation.js";

export const newResetToken=()=>randomBytes(32).toString("base64url");
export const resetDigest=token=>createHash("sha256").update(token).digest("hex");
const invalid=()=>new AppError("Reset link is invalid or expired. Request a new link.",400,"INVALID_RESET_TOKEN");
const badInput=()=>new AppError("Provide valid password reset fields.",400,"INVALID_RESET_INPUT");
const hasOnly=(body,keys)=>body&&typeof body==="object"&&!Array.isArray(body)&&Object.keys(body).length===keys.length&&keys.every(k=>Object.hasOwn(body,k));
export function parseRequest(body){
 if(!hasOnly(body,["email"]))throw badInput();
 const email=validEmail(body.email);if(!email)throw badInput();return email;
}
export function parseConfirmation(body){
 if(!hasOnly(body,["token","password","confirmPassword"])||typeof body.token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(body.token))throw badInput();
 const pw=body.password;
 if(typeof pw!=="string"||pw!==body.confirmPassword||pw.length<MIN_PASSWORD_LENGTH||Buffer.byteLength(pw,"utf8")>128||pw.includes("\0")||!pw.trim())throw new AppError("Passwords must match and satisfy the registration password policy.",400,"INVALID_RESET_INPUT");
 return {token:body.token,password:pw};
}
const ns="namma_devanga_matrimony";
export function createRecoveryService({pool,environment,rateSecret,enabled=()=>true,limitCounter=incrementLimit,derive=hashPassword,wait=sleep,now=Date.now}){
 let hashing=0;
 async function rate(scope,subject,seconds,max){
  return limitCounter(pool,scope,hashRateLimitKey(rateSecret,scope,subject),seconds,max);
 }
 return {
  async request(body,ip){
   const start=now(),email=parseRequest(body);
   if(!await rate("reset-request-ip",ip,3600,20))throw new AppError("Too many requests. Try again later.",429,"RESET_RATE_LIMITED");
   // Account quota is enforced for *all* addresses, including nonexistent ones.
   // Always respond identically after the same minimum response delay.
   try{
    if(await rate("reset-request-email",email,3600,3)&&enabled())
      await pool.query(`SELECT ${ns}.queue_member_password_reset($1,$2,$3)`,[email,environment,randomUUID()]);
   }finally{await wait(Math.max(0,300-(now()-start)));}
  },
  async confirm(body,ip){
   const {token,password}=parseConfirmation(body);
   if(!await rate("reset-confirm-ip",ip,900,20))throw new AppError("Too many attempts. Try again later.",429,"RESET_RATE_LIMITED");
   const digest=resetDigest(token);
   if(!await rate("reset-confirm-token",digest,900,5))throw new AppError("Too many attempts. Try again later.",429,"RESET_RATE_LIMITED");
   const {rows:[r]}=await pool.query(`SELECT ${ns}.member_reset_token_valid($1,$2) AS valid`,[digest,environment]);
   if(r?.valid!==true)throw invalid();
   if(hashing>=2)throw new AppError("Password reset is busy. Please retry.",503,"RESET_BUSY");
   hashing++;
   try{
    const passwordHash=await derive(password);
    const {rows:[result]}=await pool.query(`SELECT ${ns}.consume_member_password_reset($1,$2,$3) AS changed`,[digest,environment,passwordHash]);
    if(result?.changed!==true)throw invalid();
   }finally{hashing--;}
  },
 };
}
