import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseTarget,parseAction,parseInterestList,parseRelationships,positiveBigint } from "../src/modules/social/social.validation.js";
import * as repository from "../src/modules/social/social.repository.js";
import { createSocialService } from "../src/modules/social/social.service.js";

const auth={role:"MEMBER",userId:"11",sessionId:"00000000-0000-4000-8000-000000000001"};
const actor={userId:auth.userId,sessionId:auth.sessionId,environment:"development"};
const viewer={profile_id:"42",matrimony_id:"NDM00000042"};
const candidate="NDM00000057",candidate2="NDM00000058";
const fail=code=>e=>e.code===code;
const sql=readFileSync(new URL("../database/migrations/devanga/009_member_matches_favorites_interests.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../src/workers/emailNotificationWorker.js",import.meta.url),"utf8");

test("strict target, action and bigint input",()=>{
 assert.equal(parseTarget({matrimonyId:" ndm00000057 "}),candidate);
 assert.equal(parseAction({action:"ACCEPT"}),"ACCEPT");
 assert.equal(positiveBigint("9223372036854775807"),"9223372036854775807");
 for(const input of [null,[],{matrimonyId:"bad"},{matrimonyId:candidate,userId:"55"},{matrimonyId:candidate,email:"x@example.test"},{["__proto__"]:1}])assert.throws(()=>parseTarget(input));
 for(const input of [{action:"accepted"},{action:"PENDING"},{action:"REJECT",status:"ACCEPTED"},{}])assert.throws(()=>parseAction(input));
 assert.throws(()=>positiveBigint("9223372036854775808"));
});
test("interest list validates direction, status, query allowlist and pagination",()=>{
 assert.deepEqual(parseInterestList({}, "sent"),{direction:"sent",status:"ALL",page:1,pageSize:20});
 assert.deepEqual(parseInterestList({status:"PENDING",page:"2",pageSize:"50"},"received"),{direction:"received",status:"PENDING",page:2,pageSize:50});
 for(const [query,dir] of [[{status:"x"},"sent"],[{senderId:"1"},"sent"],[{pageSize:51},"sent"],[{},"all"],[{status:["ALL"]},"sent"]])assert.throws(()=>parseInterestList(query,dir));
});
test("relationship batch query accepts up to 50 canonical IDs, deduplicates",()=>{
 assert.deepEqual(parseRelationships({ids:"ndm00000057,NDM00000057,NDM00000058"}),[candidate,candidate2]);
 assert.throws(()=>parseRelationships({ids:""}));
 assert.throws(()=>parseRelationships({ids:Array(51).fill(candidate).join(",")}));
 assert.throws(()=>parseRelationships({ids:[candidate]}));
 assert.throws(()=>parseRelationships({ids:candidate,userId:"1"}));
});
test("matches with no preferences retain eligibility and default gender",()=>{
 const out=repository.buildMatch(viewer,"production",{own_gender:"MALE_GROOM"});
 assert.deepEqual(out.args,["42","production"]);assert.deepEqual(out.fields,[]);
 for(const x of ["p.profile_id<>$1","approval_status='APPROVED'","account_status='ACTIVE'","email_verification_mode='SMTP'","mobile_verification_mode='SMS'","18 years","member_discovery_gender($1::bigint)"])assert.ok(out.where.includes(x),x);
 assert.equal(repository.buildMatch(viewer,"development",{own_gender:"FEMALE_BRIDE"}).gender,"MALE_GROOM");
 assert.equal(repository.buildMatch(viewer,"development",{own_gender:"OTHER"}).gender,"OTHER");
});
test("matches translate all structured and text partner preferences into bound predicates",()=>{
 const pref={own_gender:"MALE_GROOM",age_min:23,age_max:29,height_min:55,height_max:63,
   partner_qualification_id:10,partner_qualification_other:"Other degree",partner_caste_id:3,
   partner_marital_status_id:4,partner_mother_tongue_id:5,partner_employment_status_id:6,
   partner_employment_sector_id:7,partner_employment_sector_other:"Other sector",
   partner_annual_income_id:8,partner_native_state_id:9,partner_native_district_id:11,
   partner_eating_habits_id:12,partner_smoking_habits_id:13,partner_drinking_habits_id:14,
   partner_sub_community:"Example",partner_education:"B.E.",partner_location:"Bengaluru",
   partner_occupation:"Engineer",partner_expectations:"Do not filter narrative"};
 const {where,args,fields}=repository.buildMatch(viewer,"development",pref);
 for(const x of ["make_interval","h.numeric_value>=","h.numeric_value<=","e.education_id=wanted.id","e.education_other","p.caste_id=","p.marital_status_id=","p.mother_tongue_id=","e.employment_status_id=","e.annual_income_id=","p.native_state_id=","p.native_district_id=","e.employment_sector_id=","e.employment_sector_other","p.eating_habits_id=","p.smoking_habits_id=","p.drinking_habits_id=","p.sub_community","e.occupation","e.work_location"])assert.ok(where.includes(x),x);
 assert.ok(args.includes("Other degree"));assert.ok(args.includes("Bengaluru"));
 assert.ok(!args.includes(pref.partner_expectations));assert.ok(!fields.includes("partnerExpectations"));
 assert.equal(fields.length,20);
});
test("Raashi and Nakshatra are applied to automatic matches",()=>{
 const out=repository.buildMatch(viewer,"development",{own_gender:"OTHER",partner_rashi_id:4,partner_nakshatra_id:7});
 assert.ok(out.fields.includes("rashi"));
 assert.ok(out.fields.includes("nakshatra"));
 assert.match(out.where,/p\.rashi_id=/);
 assert.match(out.where,/p\.nakshatra_id=/);
 assert.deepEqual(out.args,["42","development",4,7]);
});
test("text preference values are never interpolated into SQL",()=>{
 const x="x' OR 1=1 --";
 const out=repository.buildMatch(viewer,"development",{partner_sub_community:x,partner_location:x,partner_education:x,partner_occupation:x});
 assert.ok(!out.where.includes(x));assert.equal(out.args.filter(v=>v===x).length,4);
});
test("relationship projection omits private IDs and distinguishes direction",()=>{
 assert.deepEqual(repository.relationship({is_favorite:true,interest_id:"9",sender_profile_id:"42",interest_status:"ACCEPTED",email:"hidden"},viewer.profile_id),{isFavorite:true,interest:{interestId:"9",direction:"SENT",status:"ACCEPTED"}});
 assert.equal(repository.relationship({interest_id:"9",sender_profile_id:"57",interest_status:"PENDING"},"42").interest.direction,"RECEIVED");
 assert.deepEqual(repository.relationship({},viewer.profile_id),{isFavorite:false,interest:null});
});
test("matches read own partner preferences, count and paginate safe profile summaries",async()=>{
 const calls=[];
 const db={query:async(q,a)=>{calls.push({q,a});return {rows:calls.length===1?[{own_gender:"MALE_GROOM",age_min:23}]:calls.length===2?[{total:"1"}]:[{matrimony_id:candidate,full_name:"Fictional",email:"hidden",is_favorite:true,interest_id:"8",sender_profile_id:"42",interest_status:"PENDING"}]};}};
 const result=await repository.listMatches(db,viewer,"development",{page:2,pageSize:10});
 assert.deepEqual(calls[0].a,["42"]);assert.match(calls[0].q,/member_partner_preferences/);
 assert.deepEqual(calls[2].a,["42","development",23,10,10]);
 assert.equal(result.total,1);assert.equal(result.profiles[0].isFavorite,true);
 assert.equal(result.profiles[0].interest.direction,"SENT");assert.equal(result.profiles[0].email,undefined);
});
test("favorites scope list by owner, mask unavailable candidate data",async()=>{
 const calls=[];
 const db={query:async(q,a)=>{calls.push({q,a});return {rows:calls.length===1?[{total:"2"}]:[
 {target_id:candidate,matrimony_id:candidate,full_name:"Visible",is_favorite:true},
 {target_id:candidate2,matrimony_id:null,full_name:"Do not expose",is_favorite:true}
 ]};}};
 const result=await repository.listFavorites(db,viewer,"production",{page:1,pageSize:20});
 assert.deepEqual(calls[0].a,["42"]);assert.deepEqual(calls[1].a,["42","production",20,0]);
 assert.match(calls[1].q,/f.owner_profile_id=\$1/);assert.match(calls[1].q,/LEFT JOIN eligible/);
 assert.equal(result.favorites[0].profile.fullName,"Visible");
 assert.deepEqual(result.favorites[1],{matrimonyId:candidate2,favoritedAt:undefined,available:false,profile:null,isFavorite:true,interest:null});
});
test("received list scopes recipient and exposes only applicable actions",async()=>{
 const calls=[];
 const db={query:async(q,a)=>{calls.push({q,a});return {rows:calls.length===1?[{total:"3"}]:[
 {interest_id:"1",interest_status:"PENDING",target_id:candidate,matrimony_id:candidate},
 {interest_id:"2",interest_status:"PENDING",target_id:candidate2,matrimony_id:null},
 {interest_id:"3",interest_status:"ACCEPTED",target_id:candidate2,matrimony_id:candidate2}
 ]};}};
 const out=await repository.listInterests(db,viewer,"development",{direction:"received",status:"ALL",page:1,pageSize:20});
 assert.match(calls[0].q,/i.recipient_profile_id=\$1/);
 assert.deepEqual(calls[0].a,["42",null]);assert.deepEqual(calls[1].a,["42","development",null,20,0]);
 assert.deepEqual(out.interests.map(x=>[x.canAccept,x.canReject,x.canWithdraw]),[[true,true,false],[false,true,false],[false,false,false]]);
 assert.equal(out.interests[1].profile,null);
});
test("sent list scopes sender, allows withdrawing unavailable pending target",async()=>{
 const queries=[];
 const db={query:async(q,a)=>{queries.push({q,a});return {rows:queries.length===1?[{total:"1"}]:[{interest_id:"1",interest_status:"PENDING",target_id:candidate,matrimony_id:null}]};}};
 const out=await repository.listInterests(db,viewer,"development",{direction:"sent",status:"PENDING",page:1,pageSize:10});
 assert.match(queries[0].q,/i.sender_profile_id=\$1/);
 assert.equal(out.interests[0].canWithdraw,true);assert.equal(out.interests[0].canAccept,false);assert.equal(out.interests[0].canReject,false);
 assert.deepEqual(queries[0].a,["42","PENDING"]);
});
test("bulk relationship query is scoped and only emits eligible profiles",async()=>{
 const db={query:async(q,a)=>{assert.deepEqual(a,["42","production",[candidate,candidate2]]);assert.match(q,/ANY\(\$3::text\[\]\)/);assert.match(q,/approval_status='APPROVED'/);
 return {rows:[{matrimony_id:candidate,interest_id:"10",sender_profile_id:"57",interest_status:"PENDING"}]};}};
 assert.deepEqual(await repository.relationships(db,viewer,"production",[candidate,candidate2]),{relationships:[{matrimonyId:candidate,isFavorite:false,interest:{interestId:"10",direction:"RECEIVED",status:"PENDING"}}]});
});
test("write repository binds only trusted actor and target or interest ID",async()=>{
 const calls=[];const db={query:async(q,a)=>{calls.push({q,a});return {rows:[{changed:true}]};}};
 await repository.setFavorite(db,actor,candidate,true);
 await repository.sendInterest(db,actor,candidate);
 await repository.respondInterest(db,actor,"99","ACCEPT");
 assert.deepEqual(calls.map(x=>x.a),[
 ["11",auth.sessionId,"development",candidate,true],
 ["11",auth.sessionId,"development",candidate],
 ["11",auth.sessionId,"development","99","ACCEPT"]
 ]);
 for(const [i,name] of ["set_member_favorite","send_member_interest","respond_member_interest"].entries())assert.ok(calls[i].q.includes(name));
});

function fixture(repoOverrides={},notifyOverrides={}){
 const statements=[],events=[],client={query:async(q)=>{statements.push(q);return {rows:[]};},release:()=>events.push("release")};
 const row={interest_id:"99",status:"PENDING",created_at:"then",updated_at:"now",changed:true,notification_recipient:"fictional@example.test"};
 const repo={
   getViewer:async(db,a)=>{assert.equal(a.userId,"11");return viewer;},
   listMatches:async(db,v,e,p)=>{assert.equal(v.profile_id,"42");return {total:1};},
   setFavorite:async(db,a,id,add)=>({changed:true,is_favorite:add}),
   sendInterest:async(db,a,id)=>{events.push("send");return row;},
   respondInterest:async(db,a,id,action)=>{events.push("respond");return {...row,status:({ACCEPT:"ACCEPTED",REJECT:"REJECTED",WITHDRAW:"WITHDRAWN"})[action]};},
   ...repoOverrides
 };
 const service=createSocialService({pool:{connect:async()=>client},environment:"development",repo,
   notifyReceived:async(db,email,event)=>{assert.equal(db,client);assert.equal(email,row.notification_recipient);assert.equal(event,"interest:99:received");events.push("received-mail");return {queued:true};},
   notifyAccepted:async(db,email,event)=>{assert.equal(db,client);assert.equal(event,"interest:99:accepted");events.push("accepted-mail");return {queued:true};},
   ...notifyOverrides
 });
 return {service,statements,events,row};
}
test("service forbids non-members before accessing database",async()=>{
 const f=fixture();
 await assert.rejects(f.service.send({...auth,role:"ADMIN"},candidate),fail("FORBIDDEN"));
 await assert.rejects(f.service.matches(null,{page:1,pageSize:20}),fail("FORBIDDEN"));
 assert.equal(f.statements.length,0);
});
test("read service requires DB-approved live session with consistent transaction snapshot",async()=>{
 const f=fixture({getViewer:async()=>null});
 await assert.rejects(f.service.matches(auth,{page:1,pageSize:20}),fail("INVALID_SESSION"));
 assert.deepEqual(f.statements,["BEGIN","SET TRANSACTION ISOLATION LEVEL REPEATABLE READ","ROLLBACK"]);
 const g=fixture();assert.equal((await g.service.matches(auth,{page:1,pageSize:20})).total,1);
 assert.equal(g.statements.at(-1),"COMMIT");
});
test("favorite toggles have no email side effects",async()=>{
 const f=fixture();assert.deepEqual(await f.service.favorite(auth,candidate,true),{matrimonyId:candidate,isFavorite:true,changed:true});
 assert.deepEqual(await f.events,["release"]);
});
test("send queues genuine received event atomically and hides recipient email",async()=>{
 const f=fixture();const out=await f.service.send(auth,candidate);
 assert.deepEqual(out,{interestId:"99",status:"PENDING",createdAt:"then",updatedAt:"now",changed:true,notificationQueued:true});
 assert.deepEqual(f.events,["send","received-mail","release"]);assert.deepEqual(f.statements,["BEGIN","COMMIT"]);
});
test("retry of a pending interest queues no extra email",async()=>{
 const f=fixture({sendInterest:async()=>({interest_id:"99",status:"PENDING",changed:false,notification_recipient:null})});
 const out=await f.service.send(auth,candidate);assert.equal(out.changed,false);assert.equal(out.notificationQueued,false);
 assert.deepEqual(f.events,["release"]);
});
test("accept notifies sender; reject and withdraw do not email",async()=>{
 for(const [action,mail] of [["ACCEPT",true],["REJECT",false],["WITHDRAW",false]]){
   const f=fixture();const out=await f.service.respond(auth,"99",action);
   assert.equal(out.notificationQueued,mail);
   assert.deepEqual(f.events,mail?["respond","accepted-mail","release"]:["respond","release"]);
 }
});
test("retry of accepted action never duplicates notification",async()=>{
 const f=fixture({respondInterest:async()=>({interest_id:"99",status:"ACCEPTED",changed:false})});
 assert.equal((await f.service.respond(auth,"99","ACCEPT")).notificationQueued,false);
 assert.deepEqual(f.events,["release"]);
});
test("notification insertion failure rolls back the new interest",async()=>{
 const f=fixture({}, {notifyReceived:async()=>{throw Error("queue failed");}});
 await assert.rejects(f.service.send(auth,candidate),/queue failed/);
 assert.deepEqual(f.statements,["BEGIN","ROLLBACK"]);
 assert.deepEqual(f.events,["send","release"]);
});
test("distinct interest events addressed to same recipient are independent",async()=>{
 let id=0;const events=[];
 const f=fixture({sendInterest:async()=>({interest_id:String(++id),status:"PENDING",changed:true,notification_recipient:"same@example.test"})},
 {notifyReceived:async(db,email,event)=>{events.push([email,event]);return {queued:true};}});
 await f.service.send(auth,candidate);await f.service.send(auth,candidate2);
 assert.deepEqual(events,[["same@example.test","interest:1:received"],["same@example.test","interest:2:received"]]);
});
test("database errors map to public safe codes and roll back",async()=>{
 for(const [dbCode,apiCode] of [["NS001","INVALID_SESSION"],["NS002","PROFILE_NOT_FOUND"],["NS003","SELF_INTERACTION"],["NS004","INTEREST_CONFLICT"],["NS005","INTEREST_NOT_FOUND"],["NS007","INTEREST_ACTION_FORBIDDEN"],["23505","INTEREST_CONFLICT"],["40P01","RETRY_OPERATION"]]){
   const f=fixture({sendInterest:async()=>{throw Object.assign(Error("internal email/data"),{code:dbCode});}});
   await assert.rejects(f.service.send(auth,candidate),e=>e.code===apiCode&&!e.message.includes("internal"));
   assert.equal(f.statements.at(-1),"ROLLBACK");
 }
});
test("migration constraints and guarded actor, target and relationship ownership",()=>{
 for(const x of ["PRIMARY KEY(owner_profile_id,favorite_profile_id)","CHECK(owner_profile_id<>favorite_profile_id)","CHECK(sender_profile_id<>recipient_profile_id)","CREATE UNIQUE INDEX member_interests_pair_idx","LEAST(sender_profile_id,recipient_profile_id)","GREATEST(sender_profile_id,recipient_profile_id)","FOR UPDATE OF p,u,s","s.session_id=p_session_id","s.revoked_at IS NULL","p.approval_status='APPROVED'","u.account_status='ACTIVE'","i.sender_profile_id=v_actor OR i.recipient_profile_id=v_actor","v_row.sender_profile_id<>v_actor","v_row.recipient_profile_id<>v_actor","v_row.status<>'PENDING'","v_row.status=v_next","f.owner_profile_id=v_actor","s.environment=p_environment"])assert.ok(sql.includes(x),x);
 assert.doesNotMatch(sql,/DROP TABLE|TRUNCATE|DELETE FROM namma_devanga_matrimony.member_profiles/i);
 assert.doesNotMatch(sql,/GRANT (?:INSERT|UPDATE|DELETE|ALL) ON namma_devanga_matrimony.member_(?:favorites|interests)/i);
});
test("existing per-interest events remain durable; Batch 13 groups delivery without dropping them",()=>{
 assert.match(sql,/DROP INDEX IF EXISTS namma_devanga_matrimony.one_interest_email_per_day_idx/);
 assert.doesNotMatch(sql,/DELETE FROM namma_devanga_matrimony.email_notification_queue|DROP CONSTRAINT/);
 const queue=readFileSync(new URL("../src/modules/notifications/notificationQueue.js",import.meta.url),"utf8");
 const dispatch=readFileSync(new URL("../src/modules/notifications/notificationDispatch.js",import.meta.url),"utf8");
 for(const s of ["claimImmediate","claimDigest","dispatchClaim"])assert.ok(worker.includes(s),s);
 for(const s of ["FOR UPDATE SKIP LOCKED","interest_day<c.today","ON CONFLICT(recipient,send_day) DO NOTHING"])assert.ok(queue.includes(s),s);
 for(const s of ["DELIVERY_QUOTA_EXHAUSTED","EMAIL_NOTIFICATION_EVENTS","sendEmail("])assert.ok(dispatch.includes(s),s);
});
test("new router stays within previous member authentication boundary",()=>{
 const routes=readFileSync(new URL("../src/modules/members/member.routes.js",import.meta.url),"utf8");
 assert.ok(routes.indexOf("router.use(requireAuth,requireMember)")<routes.indexOf("router.use(socialRoutes)"));
});


test("migration 022 preserves withdrawn attempts with new identity and current unordered pair uniqueness",()=>{
 const sql=readFileSync(new URL("../database/migrations/devanga/022_resend_withdrawn_interest.sql",import.meta.url),"utf8");
 for(const snippet of ["ADD COLUMN IF NOT EXISTS superseded_at","CREATE UNIQUE INDEX IF NOT EXISTS member_interests_current_pair_idx",
   "WHERE superseded_at IS NULL","AND i.superseded_at IS NULL","v_row.sender_profile_id=v_actor AND v_row.status='WITHDRAWN'",
   "SET superseded_at=clock_timestamp()","INSERT INTO namma_devanga_matrimony.member_interests AS i(sender_profile_id,recipient_profile_id)",
   "member_discovery_gender(v_actor)","FOR UPDATE","lock_social_actor","lock_social_candidate"])assert.ok(sql.includes(snippet),snippet);
 assert.doesNotMatch(sql,/DELETE FROM|DROP TABLE|TRUNCATE/i);
 assert.match(sql,/v_row.sender_profile_id=v_actor AND v_row.status='PENDING'/);
});
test("current attempt only is included in all relationship joins and both interest list queries",async()=>{
 const check=async(fn)=>{
   const queries=[];
   const db={query:async q=>{queries.push(q);return {rows:q.includes("count(*)")?[{total:"0"}]:[]}}};
   await fn(db);return queries;
 };
 const paging={page:1,pageSize:12};
 for(const fn of [db=>repository.listMatches(db,viewer,"development",paging),
    db=>repository.listFavorites(db,viewer,"development",paging),
    db=>repository.relationships(db,viewer,"development",[candidate])]){
   assert.match((await check(fn)).at(-1),/i.superseded_at IS NULL/);
 }
 for(const direction of ["sent","received"]){
   const sql=await check(db=>repository.listInterests(db,viewer,"development",{...paging,direction,status:"WITHDRAWN"}));
   for(const q of sql)assert.match(q,/i.superseded_at IS NULL/);
 }
});
