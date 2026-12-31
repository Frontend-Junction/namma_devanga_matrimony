import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateBiodata} from "../src/modules/biodata/biodata.validation.js";
import {insertBiodata} from "../src/modules/biodata/biodata.repository.js";
import {browseDetail, browse, summary, getViewer} from "../src/modules/members/member.repository.js";
import {listMatches,listFavorites,listInterests} from "../src/modules/social/social.repository.js";
import {parseEdit} from "../src/modules/members/member.validation.js";
const fixture=JSON.parse(readFileSync(new URL("../examples/biodata-registration.json",import.meta.url),"utf8"));
const validate=(overrides)=>validateBiodata(JSON.stringify({...fixture,...overrides}),1);

test("contact sharing is a distinct opt-in; older clients remain opted out",()=>{
  assert.equal(validate({}).contactSharingConsent,false);
  assert.equal(validate({contactSharingConsent:false}).contactSharingConsent,false);
  assert.equal(validate({contactSharingConsent:true}).contactSharingConsent,true);
  for(const value of ["true",1,null,{},[]])assert.throws(()=>validate({contactSharingConsent:value}),e=>e.code==="BIODATA_VALIDATION_ERROR");
  assert.throws(()=>validate({consent:false,contactSharingConsent:true}),e=>e.code==="BIODATA_VALIDATION_ERROR");
});

test("registration write includes sharing permission and timestamp only for explicit true",async()=>{
  for(const consent of [undefined,false,true]){
    const calls=[];
    const db={query:async(sql,params)=>{calls.push({sql,params});return {rows:[{profile_id:"1"}]};}};
    const resolved={fields:validate({}).fields,languages:[]};
    await insertBiodata(db,"2",resolved,[],0,consent);
    const {sql,params}=calls[0];
    if(consent===true){
      assert.match(sql,/contact_sharing_enabled, contact_sharing_updated_at/);
      assert.equal(params.at(-2),true);
      assert(params.at(-1) instanceof Date);
    }else assert.doesNotMatch(sql,/contact_sharing_enabled|contact_sharing_updated_at/);
  }
});

test("full profile maps additional allowlisted biodata; contact and identity-secret fields stay absent",async()=>{
  const row={profile_id:"1",matrimony_id:"NDM00000001",place_of_birth:"Bengaluru",weight:"65.00",weight_unit:"kg",physical_status:"No disability",institution:"Fixture college",employer:"Fixture employer",work_location:"Bengaluru",citizenship:"India",father_occupation:"Teacher",mother_occupation:"Business",mother_name:"Example Mother",native_state:"Karnataka",native_district:"Example district",current_city:"Bengaluru",family_location:"Fixture city",family_about:"Fixture family",brothers_count:"1",sisters_count:"0",married_brothers_count:"0",married_sisters_count:"0",contact_sharing_enabled:false,email:"secret@example.test",mobile:"secret",password_hash:"secret",date_of_birth:"secret",father_name:"Example Father"};
  for(const paid of [undefined,false,true]){
    const db={query:async(sql)=>{
      if(sql.includes("SELECT p.profile_id::text AS profile_id")){
        assert.match(sql,/coalesce\(f.brothers_count_other,bc.name\)/);
        assert.match(sql,/coalesce\(e.citizenship_other,ct.name,e.citizenship\)/);
        assert.doesNotMatch(sql,/u\.email\b|u\.mobile\b|password_hash/);
        if(paid===true)assert.match(sql,/f\.father_name,f\.mother_name/);
        else assert.doesNotMatch(sql,/f\.father_name|f\.mother_name|f\.father_occupation|f\.mother_occupation|f\.family_location/);
        // Return all fields deliberately to ensure the response mapper also redacts.
        return {rows:[row]};
      }
      return {rows:[]};
    }};
    const result=await browseDetail(db,{profile_id:"9",has_paid_details:paid},"development",row.matrimony_id);
    assert.equal(result.hasPaidDetails,paid===true);
    assert.equal(result.weight,65);assert.equal(result.weightUnit,"kg");
    assert.equal(result.physicalStatus,"No disability");
    assert.equal(result.institution,"Fixture college");
    assert.equal(result.employer,"Fixture employer");
    assert.equal(result.currentCity,"Bengaluru");
    assert.equal(result.sistersCount,"0");
    assert.equal(result.marriedBrothersCount,"0");
    const protectedValues={fatherName:"Example Father",motherName:"Example Mother",fatherOccupation:"Teacher",
      motherOccupation:"Business",familyLocation:"Fixture city",nativeState:"Karnataka",nativeDistrict:"Example district"};
    for(const [key,value] of Object.entries(protectedValues)){
      if(paid===true)assert.equal(result[key],value);
      else assert.equal(Object.hasOwn(result,key),false,key);
    }
    for(const key of ["email","mobile","contacts","passwordHash","password_hash","dateOfBirth","date_of_birth","father_name"])assert.equal(Object.hasOwn(result,key),false);
  }
});

test("missing or legacy 0.01 weight stays null on create, edit and browse detail; real weights survive",async()=>{
  for(const weight of [undefined,null,"","0.01",0.01,65.5,"52.40"]){
    const expected=Number(weight)>0.01?Number(weight):null;
    assert.equal(validate({weight}).fields.member_profiles.weight,expected);
    const edit=JSON.parse(readFileSync(new URL("../examples/member-profile-edit.json",import.meta.url),"utf8"));
    edit.biodata.weight=weight;
    assert.equal(parseEdit(JSON.stringify(edit),1).fields.member_profiles.weight,expected);
    const db={query:async(sql)=>({rows:sql.includes("SELECT p.profile_id::text AS profile_id")?
      [{profile_id:"1",matrimony_id:"NDM00000001",weight,weight_unit:"kg"}]:[]})};
    const detail=await browseDetail(db,{profile_id:"9"},"development","NDM00000001");
    assert.equal(detail.weight,expected);
    assert.equal(detail.weightUnit,expected===null?null:"kg");
  }
  assert.throws(()=>validate({weight:0}));
});

test("paid details use authenticated current subscription, never claimed viewer or target fields",async()=>{
  const actor={userId:"1",sessionId:"00000000-0000-4000-8000-000000000001",environment:"development"};
  const db={query:async(sql,args)=>{
    assert.match(sql,/effective_member_membership\(p.profile_id,CURRENT_TIMESTAMP\)/);
    assert.match(sql,/m.kind='PAID' AND m.subscription_id IS NOT NULL/);
    assert.match(sql,/s.revoked_at IS NULL/);
    assert.deepEqual(args,[actor.userId,actor.sessionId,actor.environment]);
    return {rows:[{profile_id:"9",has_paid_details:false}]};
  }};
  assert.equal((await getViewer(db,actor)).has_paid_details,false);
});

test("browse, matches, favorites and interests omit protected location fields for free viewers",async()=>{
  const row={matrimony_id:"NDM00000001",current_city:"Bengaluru",native_state:"Karnataka",native_district:"Example district"};
  const db={query:async(sql)=>({rows:sql.includes("count(*)")?[{total:"1"}]:sql.includes("SELECT pp.*")?[{}]:[row]})};
  for(const paid of [false,true]){
    const viewer={profile_id:"9",has_paid_details:paid},page={page:1,pageSize:12};
    const candidates=[
      summary(row,viewer),
      (await browse(db,viewer,"development",{},page)).profiles[0],
      (await listMatches(db,viewer,"development",page)).profiles[0],
      (await listFavorites(db,viewer,"development",page)).favorites[0].profile,
      (await listInterests(db,viewer,"development",{...page,direction:"received",status:"ALL"})).interests[0].profile,
    ];
    for(const profile of candidates){
      assert.equal(profile.currentCity,"Bengaluru");
      assert.equal(Object.hasOwn(profile,"nativeState"),paid);
      assert.equal(Object.hasOwn(profile,"nativeDistrict"),paid);
      if(paid){assert.equal(profile.nativeState,"Karnataka");assert.equal(profile.nativeDistrict,"Example district");}
    }
  }
});
