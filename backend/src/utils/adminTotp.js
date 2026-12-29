// RFC 6238 TOTP: SHA-1, 6 digits, 30 seconds, narrow ±1 time-step tolerance.
// This shared secret is independent of the member registration OTP provider.
import { createHmac, createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";

const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function createTotpSecret() { return randomBytes(20); }
export function base32Encode(secret) {
  let bits=0,value=0,out="";
  for (const byte of secret) {
    value=(value<<8)|byte; bits+=8;
    while (bits>=5) { out+=alphabet[(value>>>(bits-5))&31]; bits-=5; }
    value &= (1<<bits)-1;
  }
  if(bits) out+=alphabet[(value<<(5-bits))&31];
  return out;
}
export function totpAtCounter(secret,counter,digits=6) {
  const buf=Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h=createHmac("sha1",secret).update(buf).digest();
  const offset=h[h.length-1]&15;
  return String((h.readUInt32BE(offset)&0x7fffffff) % (10**digits)).padStart(digits,"0");
}
export function matchTotp(secret,code,lastCounter=-1,now=Date.now()) {
  if (typeof code!=="string" || !/^\d{6}$/.test(code)) return null;
  const step=Math.floor(now/30000);
  const last=BigInt(lastCounter);
  let latest=null;
  for(const counter of [step-1,step,step+1]) {
    if(counter<0) continue;
    const same=timingSafeEqual(Buffer.from(totpAtCounter(secret,counter)),Buffer.from(code));
    if(same && BigInt(counter)>last) latest=counter;
  }
  return latest;
}
const aad=userId=>Buffer.from("ndm-admin-totp-v1:"+String(userId));
export function encryptTotp(secret,key,userId) {
  if(!Buffer.isBuffer(secret)||secret.length!==20) throw new Error("Invalid TOTP seed");
  const iv=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",Buffer.from(key,"hex"),iv);
  cipher.setAAD(aad(userId));
  const data=Buffer.concat([cipher.update(secret),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),data]);
}
export function decryptTotp(stored,key,userId) {
  if(!Buffer.isBuffer(stored)||stored.length!==48) throw new Error("Invalid encrypted TOTP seed");
  const decipher=createDecipheriv("aes-256-gcm",Buffer.from(key,"hex"),stored.subarray(0,12));
  decipher.setAAD(aad(userId));
  decipher.setAuthTag(stored.subarray(12,28));
  return Buffer.concat([decipher.update(stored.subarray(28)),decipher.final()]);
}
