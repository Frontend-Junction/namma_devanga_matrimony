// Local end-to-end smoke test. Reviews a fictional Batch 6 profile permanently.
import { env } from "../src/config/environment.js";
import { authConfig } from "../src/config/auth.config.js";
import { prompts } from "./terminal-prompts.mjs";

if(env.NODE_ENV!=="development"||env.EMAIL_MODE!=="console"||env.SMS_MODE!=="console")throw new Error("Use isolated development with console email/SMS only.");
const p=prompts(),base="http://localhost:"+env.PORT+"/api/v1";
function client(){
  let accessToken=null,cookie=null;
  return {
    get token(){return accessToken;},get cookie(){return cookie;},
    async call(path,{method="GET",body,token=accessToken,sendCookie=cookie,expect=200}={}){
      const headers={"X-NDM-Client":"web"};
      if(token)headers.Authorization="Bearer "+token;
      if(sendCookie)headers.Cookie=sendCookie;
      if(body!==undefined)headers["Content-Type"]="application/json";
      const response=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30_000)});
      const out=await response.json();
      if(response.status!==expect)throw new Error(path+": expected HTTP "+expect+", received "+response.status+" ("+(out.code??"")+")");
      for(const line of response.headers.getSetCookie()){
        const part=line.split(";")[0];
        if(part.startsWith(authConfig.refreshCookieName+"="))cookie=part.endsWith("=")?null:part;
      }
      if(out.data?.accessToken)accessToken=out.data.accessToken;
      return out;
    },
  };
}
const admin=client(),member=client();
try{
  console.log("Use the existing fictional PENDING Batch 6 profile only.");
  const id=(await p.ask("Matrimony ID (NDM...): ")).trim().toUpperCase();
  if(!/^NDM\d{8,19}$/.test(id))throw new Error("Invalid Matrimony ID.");
  const email=(await p.ask("Member test email (@example.test): ")).trim().toLowerCase();
  if(!/^[^\s@]+@example\.test$/.test(email))throw new Error("Use the fictional test email only.");
  const password=await p.secret("Member test password (hidden): ");
  const adminEmail=(await p.ask("Admin email: ")).trim();
  const adminPassword=await p.secret("Admin password (hidden): ");
  const totp=authConfig.adminMfaMode==="totp"?(await p.secret("Fresh admin authenticator code (hidden): ")).trim():null;
  const login={email,password};
  let response=await member.call("/auth/login",{method:"POST",body:login,expect:403});
  if(response.code!=="PROFILE_PENDING_REVIEW")throw new Error("Member is not pending review.");
  console.log("PASS: pending member denied login.");
  await admin.call("/auth/admin/login",{method:"POST",body:{email:adminEmail,password:adminPassword,...(totp===null?{}:{totp})}});
  await admin.call("/admin/profiles?status=PENDING&page=1&pageSize=10");
  const detail=(await admin.call("/admin/profiles/"+id)).data;
  if(detail?.values?.email!==email||detail.approvalStatus!=="PENDING"||
     detail.contacts.emailVerificationMode!=="DEV"||detail.contacts.mobileVerificationMode!=="DEV")throw new Error("Not the expected console-verified PENDING test profile.");
  if(detail.photos.length<1||detail.photos.length>3)throw new Error("Unexpected photo count.");
  const photo=await fetch("http://localhost:"+env.PORT+detail.photos[0].url,{
    headers:{Authorization:"Bearer "+admin.token},signal:AbortSignal.timeout(30_000),
  });
  if(!photo.ok || !["image/jpeg","image/png"].includes(photo.headers.get("Content-Type")) ||
     (await photo.arrayBuffer()).byteLength!==detail.photos[0].sizeBytes)throw new Error("Protected photo read failed.");
  console.log("PASS: admin login, profile detail and protected photo read.");
  const choice=(await p.ask("Review test profile: APPROVED or REJECTED [APPROVED]: ")).trim().toUpperCase()||"APPROVED";
  if(!["APPROVED","REJECTED"].includes(choice))throw new Error("Invalid decision.");
  if((await p.ask("Type REVIEW to permanently apply this decision to "+id+": ")).trim()!=="REVIEW")throw new Error("Cancelled.");
  const body={decision:choice,...(choice==="REJECTED"?{reason:"Local fictional test rejection."}:{})};
  const review=await admin.call("/admin/profiles/"+id+"/review",{method:"PATCH",body});
  if(review.data.approvalStatus!==choice||review.data.notificationQueued!==true)throw new Error("Review or notification queue assertion failed.");
  console.log("PASS: profile "+choice+" and notification queued.");
  await admin.call("/admin/profiles/"+id+"/review",{method:"PATCH",body,expect:409});
  console.log("PASS: duplicate review rejected.");
  if(choice==="REJECTED"){
    response=await member.call("/auth/login",{method:"POST",body:login,expect:403});
    if(response.code!=="PROFILE_REJECTED")throw new Error("Unexpected rejection status.");
    console.log("PASS: rejected member denied login.");
  }else{
    await member.call("/auth/login",{method:"POST",body:login});
    await member.call("/auth/me");
    await member.call("/admin/profiles",{expect:403});
    console.log("PASS: approved member login, member blocked from admin routes.");
    const oldCookie=member.cookie,oldToken=member.token;
    await member.call("/auth/refresh",{method:"POST",token:null});
    if(!member.cookie||member.cookie===oldCookie)throw new Error("Refresh credential did not rotate.");
    await member.call("/auth/refresh",{method:"POST",token:null,sendCookie:oldCookie,expect:401});
    await member.call("/auth/me",{token:oldToken,expect:401});
    console.log("PASS: refresh rotation and replay revocation.");
    await member.call("/auth/login",{method:"POST",body:login});
    const currentToken=member.token;
    await member.call("/auth/logout",{method:"POST"});
    await member.call("/auth/me",{token:currentToken,expect:401});
    console.log("PASS: server-side logout revocation.");
  }
  const adminToken=admin.token;
  await admin.call("/auth/logout",{method:"POST"});
  await admin.call("/auth/me",{token:adminToken,expect:401});
  console.log("Batch 7 smoke test passed. Run the existing email worker --once to process queued test email.");
}catch(error){
  console.error("Test stopped:",error.message);
  process.exitCode=1;
}finally{p.close();}
