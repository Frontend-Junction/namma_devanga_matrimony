// Live, optional backend-only smoke test. Requires a fictional APPROVED member
// from Batch 7. Changes saved criteria; edit is opt-in and makes profile pending.
import { env } from "../src/config/environment.js";
import { prompts } from "./terminal-prompts.mjs";

if(env.NODE_ENV!=="development"||env.EMAIL_MODE!=="console"||env.SMS_MODE!=="console")
  throw new Error("Use isolated development with both delivery modes console.");
const p=prompts(),base="http://localhost:"+env.PORT+"/api/v1";
let token=null, priorCriteria=null, changedSaved=false;
async function request(path,{method="GET",body,form,expected=200,binary=false,bearer=token}={}){
  const headers={"X-NDM-Client":"web"};
  if(bearer)headers.Authorization="Bearer "+bearer;
  if(body!==undefined)headers["Content-Type"]="application/json";
  const response=await fetch(base+path,{method,headers,body:form??(body===undefined?undefined:JSON.stringify(body)),signal:AbortSignal.timeout(45_000)});
  if(binary){
    if(response.status!==expected||!["image/jpeg","image/png"].includes(response.headers.get("Content-Type")))throw new Error(path+": protected image failed.");
    const bytes=(await response.arrayBuffer()).byteLength;
    if(!bytes)throw new Error("Empty image.");
    return bytes;
  }
  const out=await response.json();
  if(response.status!==expected)throw new Error(path+": expected "+expected+", got "+response.status+" ("+(out.code??"")+")");
  return out;
}
try{
  const email=(await p.ask("Approved fictional member email (@example.test): ")).trim().toLowerCase();
  if(!/^[^\s@]+@example\.test$/.test(email))throw new Error("Use only a fictional test account.");
  const password=await p.secret("Member password (hidden): ");
  token=(await request("/auth/login",{method:"POST",body:{email,password}})).data.accessToken;
  await request("/members/me/profile",{expected:401,bearer:null});
  const own=(await request("/members/me/profile")).data;
  if(own.values.email!==email||own.approvalStatus!=="APPROVED"||!own.revision||own.photos.length<1||own.photos.length>3||
    own.photos.filter(x=>x.isPrimary).length!==1)throw new Error("Unexpected own profile.");
  await request("/members/me/photos/"+own.photos[0].photoId,{binary:true});
  console.log("PASS: own editable data and protected photos; anonymous denied.");

  priorCriteria=(await request("/members/me/saved-search")).data;
  changedSaved=true;
  const criteria={ageMin:18,ageMax:120,motherTongue:own.values.motherTongue};
  const search=(await request("/members/search",{method:"POST",body:{criteria,page:1,pageSize:10,save:true}})).data;
  if(search.profiles.some(row=>row.matrimonyId===own.matrimonyId||Object.hasOwn(row,"email")||Object.hasOwn(row,"mobile")))
    throw new Error("Own profile or private contact in results.");
  const saved=(await request("/members/me/saved-search")).data;
  if(saved.criteria.ageMin!==18||saved.criteria.motherTongue!==own.values.motherTongue)throw new Error("Saved search not preserved.");
  await request("/members/me/saved-search",{method:"DELETE"});
  if(Object.keys((await request("/members/me/saved-search")).data.criteria).length!==0)throw new Error("Saved search did not clear.");
  console.log("PASS: search, saved criteria, clear, own-profile exclusion.");

  const listed=(await request("/members/profiles?page=1&pageSize=20")).data;
  if(listed.profiles.some(row=>row.matrimonyId===own.matrimonyId))throw new Error("Own profile in browse.");
  const target=listed.profiles[0];
  if(target){
    const detail=(await request("/members/profiles/"+target.matrimonyId)).data;
    if(detail.email||detail.mobile||detail.dateOfBirth||detail.passwordHash)throw new Error("Private field exposed.");
    if(detail.photos.length)await request("/members/profiles/"+target.matrimonyId+"/photos/"+detail.photos[0].photoId,{binary:true});
    console.log("PASS: exact Matrimony ID lookup and protected candidate photos.");
  }else console.log("SKIP: candidate detail; register and approve a second fictional member.");
  await request("/members/profiles/"+own.matrimonyId,{expected:404});
  await request("/members/search",{method:"POST",body:{criteria:{ageMin:30,ageMax:20}},expected:400});
  // Restore prior preferences. Do not delete the account or any real records.
  if(priorCriteria.updatedAt!==null)await request("/members/me/saved-search",{method:"PUT",body:{criteria:priorCriteria.criteria}});
  else await request("/members/me/saved-search",{method:"DELETE"});
  changedSaved=false;

  const confirm=(await p.ask("Optional edit: resubmit this fictional profile for admin review? Type EDIT to proceed: ")).trim();
  if(confirm==="EDIT"){
    const values={...own.values};delete values.email;delete values.mobile;delete values.consent;
    values.aboutMe=(values.aboutMe??"").slice(0,1450)+" Updated by local Batch 8 smoke test.";
    const edit={revision:own.revision,biodata:values,photoOrder:own.photos.map(x=>({photoId:x.photoId})),
      primaryPhotoIndex:own.photos.findIndex(x=>x.isPrimary),consent:true};
    const form=new FormData();form.append("edit",JSON.stringify(edit));
    const result=(await request("/members/me/profile",{method:"PUT",form})).data;
    if(result.approvalStatus!=="PENDING"||BigInt(result.revision)!==BigInt(own.revision)+1n)throw new Error("Edit did not enter review.");
    await request("/members/me/profile",{expected:401});
    const pending=await request("/auth/login",{method:"POST",body:{email,password},expected:403,bearer:null});
    if(pending.code!=="PROFILE_PENDING_REVIEW")throw new Error("Edited member not pending.");
    console.log("PASS: edit, revision, pending review and session revocation. Reapprove this test profile with Batch 7.");
    token=null;
  }else{
    await request("/auth/logout",{method:"POST"});token=null;
    console.log("SKIP: optional edit.");
  }
  console.log("Batch 8 live smoke test completed (see any SKIP messages).");
}catch(error){
  console.error("Test stopped:",error.message);
  process.exitCode=1;
}finally{
  if(token){
    if(changedSaved&&priorCriteria){
      try{
        if(priorCriteria.updatedAt!==null)await request("/members/me/saved-search",{method:"PUT",body:{criteria:priorCriteria.criteria}});
        else await request("/members/me/saved-search",{method:"DELETE"});
      }catch{console.error("Saved search restoration failed; restore manually on the test account.");}
    }
    try{await request("/auth/logout",{method:"POST"});}catch{/* session may already be revoked */}
  }
  p.close();
}
