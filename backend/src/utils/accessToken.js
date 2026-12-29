// Intentionally fixed JWT profile (HS256 only). Not a general-purpose JWT parser.
// No algorithm negotiation, key IDs, untrusted keys, external URLs or PII.
import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "./apiResponse.js";

const HEADER = Buffer.from(JSON.stringify({ alg:"HS256",typ:"ndm-access+jwt" })).toString("base64url");
const ISSUER = "namma-devanga-matrimony";
const CLAIMS = ["aud","exp","iat","iss","sid","sub"];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const validUser = v => typeof v === "string" && /^[1-9]\d{0,18}$/.test(v) && BigInt(v) <= 9223372036854775807n;
const reject = () => new AppError("Session token is invalid or expired.",401,"INVALID_ACCESS_TOKEN");
const mac = (secret,input) => createHmac("sha256",Buffer.from(secret,"hex")).update(input).digest();
function decode(segment) {
  if (!/^[A-Za-z0-9_-]+$/.test(segment)) throw reject();
  const buf = Buffer.from(segment,"base64url");
  if (buf.toString("base64url") !== segment) throw reject();
  return buf;
}
export function signAccessToken(config,{userId,sessionId,expiresAt},now = Date.now()) {
  const iat = Math.floor(now/1000);
  const exp = Math.min(iat+config.accessSeconds,Math.floor(new Date(expiresAt).getTime()/1000));
  if (!validUser(String(userId)) || !uuid.test(sessionId) || !Number.isSafeInteger(exp) || exp <= iat) throw reject();
  const payload = { iss:ISSUER,aud:ISSUER+":"+config.environment,sub:String(userId),sid:sessionId,iat,exp };
  const body = HEADER+"."+Buffer.from(JSON.stringify(payload)).toString("base64url");
  return { accessToken:body+"."+mac(config.jwtSecret,body).toString("base64url"),accessTokenExpiresAt:new Date(exp*1000).toISOString() };
}
export function verifyAccessToken(config,token,now = Date.now()) {
  if (typeof token !== "string" || token.length > 2048) throw reject();
  const parts = token.split(".");
  if (parts.length!==3 || parts[0]!==HEADER) throw reject();
  const [header,body,signature] = parts;
  const supplied = decode(signature);
  const expected = mac(config.jwtSecret,header+"."+body);
  if (supplied.length!==expected.length || !timingSafeEqual(expected,supplied)) throw reject();
  let p;
  try { p=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(decode(body))); } catch { throw reject(); }
  const seconds=Math.floor(now/1000);
  if (!p || typeof p!=="object" || Array.isArray(p) ||
      Object.keys(p).sort().join(",")!==CLAIMS.join(",") ||
      p.iss!==ISSUER || p.aud!==ISSUER+":"+config.environment ||
      !validUser(p.sub) || typeof p.sid!=="string" || !uuid.test(p.sid) ||
      !Number.isSafeInteger(p.iat) || !Number.isSafeInteger(p.exp) ||
      p.iat>seconds+5 || p.exp<=seconds || p.exp<=p.iat ||
      p.exp-p.iat>config.accessSeconds) throw reject();
  return { userId:p.sub,sessionId:p.sid };
}
