import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCriteria, parseSearch, pagination, matrimonyId, positiveBigint, parseEdit, resolveCriteria, SEARCH_MASTERS } from "../src/modules/members/member.validation.js";
import * as repository from "../src/modules/members/member.repository.js";
import { createMemberService } from "../src/modules/members/member.service.js";
import { PROFILE_FIELDS } from "../src/modules/biodata/biodata.fields.js";

const editExample = () => JSON.parse(readFileSync(new URL("../examples/member-profile-edit.json",import.meta.url),"utf8"));
const input = (example=editExample(),count=1) => parseEdit(JSON.stringify(example),count,new Date("2026-12-29T12:00:00Z"));
const fail = code => e=>e.code===code;
const viewer={profile_id:"57",matrimony_id:"NDM00000057",revision:"1"};
const actor={userId:"41",sessionId:"00000000-0000-4000-8000-000000000001",environment:"development"};
const auth={...actor,role:"MEMBER"};
const sql=readFileSync(new URL("../database/migrations/devanga/008_member_profiles_and_search.sql",import.meta.url),"utf8");

test("15 conceptual search fields; defaults and blanks",()=>{
  assert.equal(SEARCH_MASTERS.length+3,15);
  assert.deepEqual(parseSearch({criteria:{gender:"",ageMin:null}}),{criteria:{},page:1,pageSize:20,save:true});
  assert.deepEqual(parseSearch({criteria:{ageMin:"22",ageMax:30},page:"2",pageSize:10,save:false}),{criteria:{ageMin:22,ageMax:30},page:2,pageSize:10,save:false});
});
test("reject invalid ranges, types, injected/unknown field keys and user overrides",()=>{
  for(const bad of [{ageMin:17},{ageMax:121},{ageMin:31,ageMax:30},{gender:{}},{gender:0},{casteOther:"x"},{nativeDistrict:1},{course:1},{userId:"41"},{approvalStatus:"PENDING"},{["__proto__"]:1}])
    assert.throws(()=>parseCriteria(bad));
  assert.throws(()=>parseSearch({criteria:{},save:"true"}));
  assert.throws(()=>pagination({page:0}));
  assert.throws(()=>pagination({pageSize:51}));
  assert.throws(()=>pagination({page:["1","2"]}));
});
test("exact matrimony ID format and bigint bounds",()=>{
  assert.equal(matrimonyId(" ndm00000057 "),"NDM00000057");
  assert.equal(positiveBigint("9223372036854775807"),"9223372036854775807");
  for(const val of ["0","01","9223372036854775808",1,"12;--"])assert.throws(()=>positiveBigint(val));
  for(const val of ["NDM1","NEK00000001","NDM00000001x",null])assert.throws(()=>matrimonyId(val));
});
test("search resolves master IDs, ages, inches and dependent parent IDs",async()=>{
  const calls=[];
  const lookup=async(db,group,value,key,parent)=>{
    calls.push({group,value,key,parent});
    if(group==="ageOptions")return {id:10,numeric_value:Number(value),requires_other:false};
    if(group==="heightOptions")return {id:value,numeric_value:value===2?56:66,requires_other:false};
    return {id:({qualifications:8,courses:13,states:4,districts:9,castes:15})[group],requires_other:group==="castes"};
  };
  const resolved=await resolveCriteria({},parseCriteria({ageMin:22,heightMin:2,heightMax:3,education:"Bachelor",course:"CSE",nativeState:"Karnataka",nativeDistrict:"Bengaluru",caste:"Other",casteOther:"Example"}),lookup);
  assert.deepEqual(resolved,{canonical:{ageMin:22,heightMin:2,heightMax:3,caste:15,casteOther:"Example",education:8,course:13,nativeState:4,nativeDistrict:9},heights:{heightMin:56,heightMax:66}});
  assert.equal(calls.find(x=>x.key==="course").parent,8);
  assert.equal(calls.find(x=>x.key==="nativeDistrict").parent,4);
});
test("reject inactive/invalid master, Other mismatch and reversed height limits",async()=>{
  await assert.rejects(resolveCriteria({},parseCriteria({ageMin:22}),async()=>null));
  await assert.rejects(resolveCriteria({},parseCriteria({heightMin:2}),async()=>({id:2,requires_other:true,numeric_value:null})));
  await assert.rejects(resolveCriteria({},parseCriteria({caste:2,casteOther:"X"}),async()=>({id:2,requires_other:false})));
  await assert.rejects(resolveCriteria({},parseCriteria({heightMin:3,heightMax:2}),async(d,g,v)=>({id:v,numeric_value:v===3?70:60})));
});
test("SQL search is parameterized, approved/verified only, adult only, excludes own",()=>{
  const toxic="x' OR 1=1 --";
  const {where,args}=repository.buildSearch(viewer,"production",{canonical:{ageMin:22,ageMax:29,caste:4,casteOther:toxic,subCommunity:toxic},heights:{heightMin:55,heightMax:64}});
  assert.ok(!where.includes(toxic));
  assert.equal(args.filter(x=>x===toxic).length,2);
  assert.deepEqual(args.slice(0,2),["57","production"]);
  for(const term of ["p.profile_id<>$1","approval_status='APPROVED'","account_status='ACTIVE'","email_verified_at IS NOT NULL","mobile_verified_at IS NOT NULL","email_verification_mode='SMTP'","mobile_verification_mode='SMS'","18 years","h.numeric_value>=","h.numeric_value<=","p.caste_id="])assert.ok(where.includes(term),term);
});
test("public summary is allowlisted and does not expose private fields or image bytes",()=>{
  const data=repository.summary({matrimony_id:"NDM00000099",full_name:"Test Member",age:26,primary_photo_id:"6",
    email:"private@example.test",mobile:"secret",date_of_birth:"secret",image_data:"secret",password_hash:"secret",profile_id:"99",user_id:"41"});
  assert.equal(data.primaryPhoto.url,"/api/v1/members/profiles/NDM00000099/photos/6");
  for(const k of ["email","mobile","date_of_birth","dateOfBirth","password_hash","passwordHash","image_data","profile_id","user_id"])assert.equal(Object.hasOwn(data,k),false);
});
test("browse count, stable pagination and bound offset",async()=>{
  const calls=[];
  const db={query:async(q,a)=>{calls.push({q,a});return {rows:q.includes("count(*)")?[{total:"21"}]:[{matrimony_id:"NDM00000099"}]};}};
  const out=await repository.browse(db,viewer,"development",{canonical:{caste:4}},{page:2,pageSize:10});
  assert.equal(out.total,21);assert.equal(out.profiles.length,1);
  assert.deepEqual(calls[1].a,["57","development",4,10,10]);
  assert.match(calls[1].q,/ORDER BY p.created_at DESC,p.profile_id DESC/);
});
test("candidate photo must match both eligible profile and photo ID; own photo scoped",async()=>{
  const calls=[],db={query:async(q,a)=>{calls.push({q,a});return {rows:[]};}};
  assert.equal(await repository.browsePhoto(db,viewer,"production","NDM00000099","3"),null);
  assert.deepEqual(calls[0].a,["57","production","NDM00000099","3"]);
  assert.match(calls[0].q,/p.matrimony_id=\$3 AND ph.photo_id=\$4/);
  assert.match(calls[0].q,/approval_status='APPROVED'/);
  assert.equal(await repository.ownPhoto(db,viewer,"12"),null);
  assert.deepEqual(calls[1].a,["57","12"]);
});
test("missing/hidden candidate detail does not fetch photos or languages",async()=>{
  let calls=0;
  const db={query:async(q,a)=>{calls++;assert.deepEqual(a,["57","development","NDM00000099"]);assert.match(q,/approval_status='APPROVED'/);return {rows:[]};}};
  assert.equal(await repository.browseDetail(db,viewer,"development","NDM00000099"),null);
  assert.equal(calls,1);
});
test("saved criteria SQL is scoped to session-derived user",async()=>{
  const calls=[],db={query:async(q,a)=>{calls.push({q,a});return {rows:[{criteria:{ageMin:22}}]};}};
  await repository.getSavedSearch(db,actor);await repository.saveSearch(db,actor,{ageMin:22});await repository.clearSearch(db,actor);
  assert.deepEqual(calls.map(x=>x.a),[["41"],["41",'{"ageMin":22}'],["41"]]);
  assert.match(calls[1].q,/ON CONFLICT\(user_id\) DO UPDATE/);
});
test("edit accepts retained/new photos in order; no new uploads necessary",()=>{
  assert.deepEqual(input().photoOrder,[{photoId:"1"},{uploadIndex:0}]);
  const e=editExample();e.photoOrder=[{photoId:"4"},{photoId:"1"}];e.primaryPhotoIndex=1;
  const parsed=input(e,0);assert.equal(parsed.primaryPhotoIndex,1);assert.equal(parsed.fields.member_profiles.date_of_birth,"1997-04-09");
});
test("edit rejects injected account fields and login identity edits",()=>{
  for(const k of ["userId","profileId","email","mobile","password","role","approvalStatus","emailVerifiedAt"]){const e=editExample();e.biodata[k]="x";assert.throws(()=>input(e),fail("INVALID_MEMBER_INPUT"));}
  const e=editExample();e.consent=false;assert.throws(()=>input(e));e.consent=true;e.revision=1;assert.throws(()=>input(e));
});
test("edit enforces 1–3 photos, exactly one primary and no duplicate/unused uploads",()=>{
  for(const order of [[],[{photoId:"1"},{photoId:"2"},{photoId:"3"},{photoId:"4"}],[{photoId:"1"},{photoId:"1"}],[{uploadIndex:0},{uploadIndex:0}],[{uploadIndex:1}],[{photoId:"1",uploadIndex:0}],[{photoId:"1"}]]){
    const e=editExample();e.photoOrder=order;assert.throws(()=>input(e));
  }
  const e=editExample();e.primaryPhotoIndex=2;assert.throws(()=>input(e));
  e.primaryPhotoIndex=0;e.photoOrder=[{uploadIndex:0}];assert.doesNotThrow(()=>input(e));
});
test("edit reuses prior text/date checks",()=>{
  for(const [key,val] of [["dateOfBirth","2020-01-01"],["fullName",""],["aboutMe","too short"],["timeOfBirth","25:00"],["weight","-1"],["languages",{}]]){const e=editExample();e.biodata[key]=val;assert.throws(()=>input(e));}
});
test("edit stored-function args contain actor and allowlisted normalized values, not arbitrary target",async()=>{
  const db={query:async(q,a)=>{
    assert.match(q,/submit_member_profile_edit/);
    assert.deepEqual(a.slice(0,4),["41",actor.sessionId,"development","1"]);
    const uploads=JSON.parse(a[8]);assert.equal(uploads[0].data,Buffer.from("test").toString("base64"));
    assert.deepEqual(JSON.parse(a[6]),[{photoId:"1"},{uploadIndex:0}]);
    return {rows:[{matrimony_id:"NDM00000057",revision:"2",approval_status:"PENDING"}]};
  }};
  const out=await repository.submitEdit(db,actor,input(),{fields:{},languages:[]},[{mime_type:"image/jpeg",image_data:Buffer.from("test"),width:1,height:1}]);
  assert.equal(out.approvalStatus,"PENDING");assert.equal(out.requiresSignIn,true);
});
function fixture(overrides={},resolver=async(d,c)=>({canonical:c,heights:{}})){
  const statements=[],events=[];
  const client={query:async(q)=>{statements.push(q);return {rows:[]};},release:()=>events.push("release")};
  const repo={
    getViewer:async(d,a)=>{assert.equal(a.userId,"41");assert.equal(a.sessionId,actor.sessionId);events.push("viewer");return viewer;},
    browse:async(d,v,e,c,p)=>{events.push("browse");return {page:p.page,profiles:[]};},
    saveSearch:async(d,a,c)=>{assert.equal(a.userId,"41");events.push("save");return {criteria:c,updated_at:"now"};},
    getSavedSearch:async()=>null,
    ownProfile:async()=>({matrimonyId:viewer.matrimony_id}),
    submitEdit:async()=>({revision:"2",approvalStatus:"PENDING",requiresSignIn:true}),
    ...overrides
  };
  const svc=createMemberService({pool:{connect:async()=>client},environment:"development",repo,criteriaResolver:resolver,masterResolver:async(d,i)=>({fields:i.fields,languages:[]})});
  return {svc,statements,events};
}
test("service requires member role and current session before data access",async()=>{
  const f=fixture({getViewer:async()=>null});
  await assert.rejects(f.svc.getOwn({...auth,role:"ADMIN"}),fail("FORBIDDEN"));
  assert.equal(f.statements.length,0);
  await assert.rejects(f.svc.getOwn(auth),fail("INVALID_SESSION"));
  assert.deepEqual(f.statements,["BEGIN","SET TRANSACTION ISOLATION LEVEL REPEATABLE READ","ROLLBACK"]);
});
test("search defaults to save, supports save:false and rolls back on write failure",async()=>{
  const f=fixture(),request=parseSearch({criteria:{ageMin:22}});
  assert.deepEqual((await f.svc.search(auth,request)).savedSearch.criteria,{ageMin:22});
  assert.deepEqual(f.events,["viewer","browse","save","release"]);
  const g=fixture();assert.equal((await g.svc.search(auth,{...request,save:false})).savedSearch,null);
  assert.deepEqual(g.events,["viewer","browse","release"]);
  const h=fixture({saveSearch:async()=>{throw new Error("write failed");}});
  await assert.rejects(h.svc.search(auth,request),/write failed/);assert.equal(h.statements.at(-1),"ROLLBACK");
});
test("missing detail and image are 404; saved criteria start empty",async()=>{
  const f=fixture({browseDetail:async()=>null,browsePhoto:async()=>null});
  assert.deepEqual(await f.svc.getSaved(auth),{criteria:{},updatedAt:null});
  await assert.rejects(f.svc.detail(auth,"NDM00000099"),fail("PROFILE_NOT_FOUND"));
  await assert.rejects(f.svc.photo(auth,"NDM00000099","1"),fail("PROFILE_NOT_FOUND"));
});
test("service rejects stale revisions; SQL errors map safely and roll back",async()=>{
  const f=fixture();await assert.rejects(f.svc.edit(auth,{...input(),revision:"2"},[]),fail("PROFILE_REVISION_CHANGED"));
  for(const [dbCode,apiCode] of [["MB001","INVALID_SESSION"],["MB002","PROFILE_REVISION_CHANGED"],["MB003","INVALID_PHOTO_SET"],["23514","INVALID_MEMBER_INPUT"],["40001","RETRY_OPERATION"]]){
    const g=fixture({submitEdit:async()=>{throw Object.assign(new Error("secret"),{code:dbCode});}});
    await assert.rejects(g.svc.edit(auth,input(),[]),e=>e.code===apiCode&&!e.message.includes("secret"));
    assert.equal(g.statements.at(-1),"ROLLBACK");
  }
  const h=fixture();assert.equal((await h.svc.edit(auth,input(),[])).approvalStatus,"PENDING");assert.deepEqual(h.statements,["BEGIN","COMMIT"]);
});
test("migration static checks: complete previous field map, lock, edit audit, pending review and revocation",()=>{
  for(const specs of Object.values(PROFILE_FIELDS))for(const f of specs)for(const col of [f.column,f.otherColumn].filter(Boolean))assert.ok(sql.includes("x."+col),col);
  for(const fragment of ["FOR UPDATE OF u,p,s","u.user_id=p_user_id AND s.session_id=p_session_id","ph.profile_id=v_profile.profile_id","OVERRIDING SYSTEM VALUE","approval_status='PENDING',reviewed_by=NULL","revision=p.revision+1","SET revoked_at=v_now","REVOKE ALL ON FUNCTION","GRANT EXECUTE ON FUNCTION"])assert.ok(sql.includes(fragment),fragment);
  assert.doesNotMatch(sql,/DROP TABLE|TRUNCATE|GRANT UPDATE ON namma_devanga_matrimony.member_profiles/i);
  assert.doesNotMatch(sql,/UPDATE namma_devanga_matrimony.users/);
});
