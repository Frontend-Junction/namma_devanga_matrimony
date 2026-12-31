import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateBiodata} from "../src/modules/biodata/biodata.validation.js";
import {resolveMasters} from "../src/modules/biodata/biodata.masters.js";
import {parseEdit} from "../src/modules/members/member.validation.js";
import {buildMatch} from "../src/modules/social/social.repository.js";
const sample=JSON.parse(readFileSync(new URL("../examples/biodata-registration.json",import.meta.url),"utf8"));
const day=new Date("2026-12-30T10:00:00Z");
const make=(v={})=>validateBiodata(JSON.stringify({...sample,...v}),1,day);
function fakeMasterDb(){return {async query(sql,args){
 if(sql.includes("qualification_id=ANY"))return {rows:args[1].includes(10)&&args[0]===20?[{id:20,code:"COURSE",requires_other:false}]:[]};
 const value=args[0],table=sql.split(" FROM ")[1]?.split(" WHERE ")[0];
 const numeric=/^\d+$/.test(String(value))?Number(value):/^\d+ ft/.test(String(value))?Number(value.split(" ")[0])*12+Number(value.split(" ")[2]):null;
 const code=value==="Male (Groom)"?"MALE_GROOM":value==="Female (Bride)"?"FEMALE_BRIDE":value==="Employed"?"EMPLOYED":"VALUE";
 return {rows:[{id:typeof value==="number"?value:value==="English"?2:1,code,numeric_value:numeric,requires_other:value==="Other"}]};
}}}
test("sub-caste optional; alternate contact remains unverified text; about me length 50–2000",()=>{
 const p=make({subCommunity:"",alternateContactNumber:"extension or alternate number",aboutMe:"x".repeat(2000)});
 assert.equal(p.fields.member_profiles.sub_community,null);
 assert.equal(p.fields.member_profiles.alternate_contact_number,"extension or alternate number");
 assert.equal(p.fields.member_profiles.about_me.length,2000);
 assert.throws(()=>make({aboutMe:"x".repeat(2001)}));
 assert.throws(()=>make({aboutMe:"x".repeat(49)}));
});
test("employment sector and annual income must be selected",()=>{
 for(const key of ["employmentSector","annualIncome"])assert.throws(()=>make({[key]:""}),new RegExp(key));
});
test("gender-specific exact birthday boundary and future dates",async()=>{
 await assert.rejects(resolveMasters(fakeMasterDb(),make({dateOfBirth:"2005-12-31"})),/Minimum age is 21/);
 await resolveMasters(fakeMasterDb(),make({dateOfBirth:"2005-12-30"}));
 await resolveMasters(fakeMasterDb(),make({gender:"Female (Bride)",dateOfBirth:"2008-12-30"}));
 assert.throws(()=>make({gender:"Female (Bride)",dateOfBirth:"2008-12-31"}));
 assert.throws(()=>make({dateOfBirth:"2027-01-01"}));
});
test("family bedagu, citizenship and multi-select preferences resolve and save",async()=>{
 const output=await resolveMasters(fakeMasterDb(),make({fatherBedagu:"Father",motherBedagu:"Mother",citizenshipId:3,partnerQualifications:[10,11],partnerCourses:[20],partnerPhysicalStatus:5,partnerNakshatra:6,partnerKujaDosham:7,partnerCitizenship:3}));
 assert.equal(output.fields.member_family.father_bedagu,"Father");
 assert.equal(output.fields.member_family.mother_bedagu,"Mother");
 assert.deepEqual(output.fields.member_partner_preferences.partner_qualification_ids,[10,11]);
 assert.deepEqual(output.fields.member_partner_preferences.partner_course_ids,[20]);
 assert.equal(output.fields.member_partner_preferences.partner_citizenship_id,3);
 await assert.rejects(resolveMasters(fakeMasterDb(),make({partnerQualifications:[11],partnerCourses:[20]})),/selected qualifications/);
 assert.throws(()=>make({partnerQualifications:[0]}));
});
test("edit checks required fields and same gender-age rule",async()=>{
 const v={...sample};for(const k of ["email","mobile","password","confirmPassword","primaryPhotoIndex","consent"])delete v[k];
 const body={revision:"1",biodata:{...v,subCommunity:"",dateOfBirth:"2005-12-31"},photoOrder:[{photoId:"1"}],primaryPhotoIndex:0,consent:true};
 await assert.rejects(resolveMasters(fakeMasterDb(),parseEdit(JSON.stringify(body),0,day)),/Minimum age is 21/);
 assert.throws(()=>parseEdit(JSON.stringify({...body,biodata:{...v,annualIncome:""}}),0,day),/annualIncome/);
});
test("new structured match filters are bound and private alternate contact is not a match filter",()=>{
 const r=buildMatch({profile_id:"1"},"development",{partner_qualification_ids:[1,2],partner_course_ids:[3],partner_physical_status_id:4,partner_citizenship_id:5,partner_nakshatra_id:6,partner_kuja_dosham_id:7,alternate_contact_number:"private"});
 for(const f of ["wanted.id=ANY","course_id=ANY","physical_status_id=","citizenship_id=","nakshatra_id=","kuja_dosham_id="])assert.ok(r.where.includes(f),f);
 assert.ok(!r.where.includes("private"));
});
