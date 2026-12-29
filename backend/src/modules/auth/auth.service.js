import { randomUUID, randomBytes, createHash } from "node:crypto";
import { AppError } from "../../utils/apiResponse.js";
import { verifyPassword } from "../../utils/password.js";
import { withTransaction } from "../../utils/transaction.js";
import { hashRateLimitKey } from "../../utils/otp.js";
import { incrementLimit } from "../otp/otp.repository.js";
import { signAccessToken,verifyAccessToken } from "../../utils/accessToken.js";
import { decryptTotp,matchTotp } from "../../utils/adminTotp.js";
import * as defaultRepo from "./auth.repository.js";

const invalidLogin=()=>new AppError("Invalid email, password or authentication code.",401,"INVALID_CREDENTIALS");
const invalidSession=()=>new AppError("Session is expired, revoked or invalid. Please sign in.",401,"INVALID_SESSION");
const dummyHash="scrypt-v1$"+"0".repeat(32)+"$"+"0".repeat(128);
const refreshValid=v=>typeof v==="string" && /^[A-Za-z0-9_-]{43}$/.test(v);
const hashRefresh=token=>createHash("sha256").update(token).digest("hex");
const newRefresh=()=>randomBytes(32).toString("base64url");
const requiresTotp=config=>config.adminMfaMode!=="password_only";

export function checkAccount(row,config,role) {
  if (!row || row.role!==role) throw invalidLogin();
  if (row.account_status!=="ACTIVE") throw new AppError("This account is unavailable.",403,"ACCOUNT_UNAVAILABLE");
  if(role==="MEMBER") {
    if (!row.email_verified_at || !row.mobile_verified_at ||
        (config.environment==="production" &&
         (row.email_verification_mode!=="SMTP"||row.mobile_verification_mode!=="SMS"))) {
      throw new AppError("Real contact verification is required.",403,"CONTACT_VERIFICATION_REQUIRED");
    }
    if(row.approval_status==="PENDING") throw new AppError("Your profile is awaiting administrator approval.",403,"PROFILE_PENDING_REVIEW");
    if(row.approval_status==="REJECTED") throw new AppError("Your profile was not approved. Please contact support.",403,"PROFILE_REJECTED");
    if(row.approval_status!=="APPROVED") throw new AppError("Your profile is unavailable.",403,"PROFILE_UNAVAILABLE");
  }
}

export function checkSession(row,config,userId) {
  if(!row || row.revoked_at || row.expired || row.environment!==config.environment ||
     (userId!==undefined && String(row.user_id)!==String(userId)) ||
     row.role_at_login!==row.role || !["MEMBER","ADMIN"].includes(row.role) ||
     (row.role==="ADMIN" && (requiresTotp(config)
       ? (!row.mfa_verified_at || !row.mfa_configured)
       : Boolean(row.mfa_verified_at)))) throw invalidSession();
  try{checkAccount(row,config,row.role);}catch{throw invalidSession();}
  return row;
}

const publicUser=row=>({
  userId:String(row.user_id),role:row.role,email:row.email,
  ...(row.role==="MEMBER"?{matrimonyId:row.matrimony_id,fullName:row.full_name,approvalStatus:row.approval_status}:{}),
});

export function createAuthService({pool,config,repo=defaultRepo,passwordVerifier=verifyPassword,
    limitCounter=incrementLimit,now=()=>Date.now()}) {
  let activeLogins=0;
  async function limit(scope,subject,seconds,max) {
    if(!await limitCounter(pool,scope,hashRateLimitKey(config.rateSecret,scope,subject),seconds,max)){
      throw new AppError("Too many authentication attempts. Try again later.",429,"AUTH_RATE_LIMITED");
    }
  }
  function result(row,session,refreshToken) {
    return {...signAccessToken(config,{userId:row.user_id,sessionId:session.session_id,expiresAt:session.expires_at},now()),
      user:publicUser(row),sessionExpiresAt:new Date(session.expires_at).toISOString(),refreshToken};
  }

  return {
    async login({email,password,totp,role,ip}) {
      await limit("auth-login-ip",ip,900,40);
      await limit("auth-login-account",role+":"+email,900,8);
      if(activeLogins>=2) throw new AppError("Login is busy. Please retry.",503,"AUTH_BUSY");
      activeLogins++;
      try{
        const account=await repo.findAccount(pool,email,role);
        // Same expensive verification for absent users to reduce enumeration.
        const passwordOk=await passwordVerifier(password,account?.password_hash??dummyHash);
        if(!account||!passwordOk) throw invalidLogin();
        if(role==="MEMBER") checkAccount(account,config,role);
        return await withTransaction(pool,async client=>{
          const current=await repo.lockAccount(client,account.user_id);
          if(!current||current.password_hash!==account.password_hash||current.role!==role) throw invalidLogin();
          let mfaVerified=false;
          if(role==="ADMIN" && current.account_status!=="ACTIVE") throw invalidLogin();
          if(role==="ADMIN" && requiresTotp(config)){
            const m=await repo.lockAdminMfa(client,current.user_id);
            if(!m) throw invalidLogin();
            let secret;
            try{secret=decryptTotp(m.encrypted_secret,config.mfaKey,current.user_id);}catch{
              // Wrong server key or corrupt credential must fail closed.
              throw invalidLogin();
            }
            const counter=matchTotp(secret,totp,m.last_counter,now());
            if(counter===null || !await repo.consumeAdminCounter(client,current.user_id,counter)) throw invalidLogin();
            mfaVerified=true;
          }
          checkAccount(current,config,role);
          const session=await repo.createSession(client,{
            sessionId:randomUUID(),userId:current.user_id,role,environment:config.environment,mfaVerified,
            ttlSeconds:role==="ADMIN"?config.adminSessionSeconds:config.memberSessionSeconds,
          });
          const refreshToken=newRefresh();
          await repo.insertRefreshToken(client,session.session_id,hashRefresh(refreshToken));
          await repo.recordLogin(client,current.user_id);
          return result(current,session,refreshToken);
        });
      }finally{activeLogins--;}
    },

    async authenticate(accessToken) {
      const claims=verifyAccessToken(config,accessToken,now());
      const session=checkSession(await repo.getSession(pool,claims.sessionId),config,claims.userId);
      return {sessionId:session.session_id,userId:String(session.user_id),role:session.role,user:publicUser(session)};
    },

    async refresh(refreshToken,ip) {
      if(!refreshValid(refreshToken)) throw invalidSession();
      await limit("auth-refresh-ip",ip,60,60);
      const hash=hashRefresh(refreshToken);
      const prior=await repo.findRefreshToken(pool,hash);
      if(!prior)throw invalidSession();
      await limit("auth-refresh-session",prior.session_id,60,20);
      const outcome=await withTransaction(pool,async client=>{
        const initial=await repo.findRefreshToken(client,hash);
        if(!initial) return null;
        // Serialize every refresh/logout on the parent session. Re-read token
        // after acquiring lock; replay commits a revocation instead of rolling back.
        const session=await repo.getSession(client,initial.session_id,true);
        if(!session || session.environment!==config.environment || session.revoked_at || session.expired) return null;
        const current=await repo.findRefreshToken(client,hash);
        if(!current || current.session_id!==session.session_id) return null;
        if(current.used_at){
          await repo.revokeSession(client,session.session_id);
          return null;
        }
        try{checkSession(session,config);}catch{
          await repo.revokeSession(client,session.session_id);
          return null;
        }
        if(!await repo.consumeRefreshToken(client,hash)) {
          await repo.revokeSession(client,session.session_id);
          return null;
        }
        const next=newRefresh();
        await repo.insertRefreshToken(client,session.session_id,hashRefresh(next));
        return result(session,session,next);
      });
      if(!outcome) throw invalidSession();
      return outcome;
    },

    // Idempotent. A valid refresh cookie allows logout even after access JWT expiry.
    async logout({accessToken,refreshToken,ip}){
      let claims=null;
      if(accessToken) {try{claims=verifyAccessToken(config,accessToken,now());}catch{}}
      const hash=refreshValid(refreshToken)?hashRefresh(refreshToken):null;
      if(!claims&&!hash)return;
      await limit("auth-logout-ip",ip,60,60);
      await withTransaction(pool,async client=>{
        // Cookie is the browser's current session. A bearer may identify another;
        // revoke both only when both credentials are valid, with locks in stable order.
        const row=hash?await repo.findRefreshToken(client,hash):null;
        const ids=[...new Set([claims?.sessionId,row?.session_id].filter(Boolean))].sort();
        for(const id of ids){
          const s=await repo.getSession(client,id,true);
          if(!s||s.environment!==config.environment||s.revoked_at) continue;
          const bearerMatches=claims?.sessionId===id&&String(s.user_id)===claims.userId;
          const cookieMatches=row?.session_id===id;
          if(bearerMatches||cookieMatches) await repo.revokeSession(client,id);
        }
      });
    },
  };
}
