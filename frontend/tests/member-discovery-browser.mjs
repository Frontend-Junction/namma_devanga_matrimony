// Contract-shaped browser regression: fictional profiles, fake photos, mock API.
// No requests to the user's database, payment service, or real members.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const base=process.env.UI_TEST_URL||"http://127.0.0.1:5173";
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
page.setDefaultTimeout(12000);
const errors=[],calls=[];
page.on("pageerror", e=>errors.push(e.message));
const actor={accessToken:"fixture-token",user:{userId:"1",role:"MEMBER",matrimonyId:"NDM00000001",fullName:"Example Member"},sessionExpiresAt:"2030-01-01"};
const candidate=(i,name)=>({
  matrimonyId:"NDM0000000"+i,fullName:name,age:24+i,height:"5 ft 4 in",gender:"Female (Bride)",profileFor:"Self",caste:"Devanga",maritalStatus:"Never married",motherTongue:"Kannada",
  currentCity:"Bengaluru",nativeState:"Karnataka",nativeDistrict:"Bengaluru Rural",education:"Bachelor of Engineering",occupation:"Software Engineer",employmentStatus:"Employed",
  primaryPhoto:{photoId:"1",url:"/api/v1/members/profiles/NDM0000000"+i+"/photos/1"},
});
const profiles=[candidate(2,"Example Candidate A"),candidate(3,"Example Candidate B"),candidate(4,"Example Candidate C")];
const id=profiles[0].matrimonyId, phone="+919000000123", email="candidate@example.test";
const photos=[1,2,3].map(i=>({photoId:String(i),position:i,isPrimary:i===2,url:"/api/v1/members/profiles/"+id+"/photos/"+i}));
const opt=(id,label,numericValue)=>({id,label,numericValue,requiresOther:false});
const masters={
  ageOptions:[opt(101,"22",22),opt(102,"25",25),opt(103,"30",30)],
  heightOptions:[opt(42,"5 ft 0 in",60),opt(13,"5 ft 4 in",64),opt(3,"6 ft 0 in",72)],
  profileCreators:[opt(1,"Self")],genders:[opt(2,"Female (Bride)")],maritalStatuses:[opt(3,"Never married")],
  languages:[opt(4,"Kannada")],physicalStatuses:[opt(5,"No disability"),opt(50,"New DB option")],
  castes:[opt(6,"Devanga")],rashis:[opt(16,"Mithuna"),opt(17,"New DB Raashi")],nakshatras:[opt(7,"Ashwini")],qualifications:[{...opt(8,"B.E."),category:"Engineering"},{...opt(22,"MBA"),category:"Management"}],
  employmentStatuses:[opt(9,"Employed")],employmentSectors:[opt(18,"Private sector")],occupations:[{...opt(19,"Software Engineer"),aliases:"Software Developer",category:"IT"},{...opt(20,"Doctor"),category:"Healthcare"}],incomeRanges:[opt(10,"5–10 lakhs")],states:[opt(11,"Karnataka")],
};
let paid=false, failContact=false, consent=true, denied=false, saved=null, interests=new Map(), favorite=new Set(), unlocks=new Set(), creditLimit=1;
let detailId=id, failProfile=false, weightValue=0.01, nextInterest=0;
const usage=()=>({limit:paid?creditLimit:0,used:paid?unlocks.size:0,remaining:paid?Math.max(0,creditLimit-unlocks.size):0});
const currentMembership=()=>({status:paid?"ACTIVE":"FREE",plan:{kind:paid?"PAID":"FREE",displayName:paid?"Sangama":"Free membership"},usage:{contacts:usage()}});
const relations=()=>profiles.map(p=>({matrimonyId:p.matrimonyId,isFavorite:favorite.has(p.matrimonyId),interest:interests.get(p.matrimonyId)}));
const paged=(key,rows,total=rows.length)=>({[key]:rows,page:1,pageSize:12,total});
await page.route("**/api/v1/**",async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname.slice(7),m=req.method();
  const headers={"access-control-allow-origin":base,"access-control-allow-credentials":"true","access-control-allow-headers":"x-ndm-client,authorization,content-type,idempotency-key","access-control-allow-methods":"GET,POST,PUT,PATCH,DELETE,OPTIONS"};
  if(m==="OPTIONS")return route.fulfill({status:204,headers});
  const body=req.postDataJSON?.();
  calls.push({m,p,body,query:u.searchParams.toString()});
  const send=(data,status=200,code="FIXTURE",message="Fixture error.")=>route.fulfill({status,headers,contentType:"application/json",body:JSON.stringify(status<400?{success:true,data}:{success:false,code,message})});
  if(p==="/auth/refresh")return send(actor);
  if(p==="/masters")return send(masters);
  if(p==="/masters/qualifications/22/courses")return send({options:[opt(23,"Finance")]});
  if(p==="/masters/qualifications/8/courses")return send({options:[opt(14,"Computer Science"),opt(21,"Information Science")]});
  if(p==="/masters/states/11/districts")return send({options:[opt(15,"Bengaluru Rural")]});
  if(p==="/members/me/saved-search"){
    if(m==="DELETE"){saved=null;return send({});}
    return send(saved?{criteria:saved,updatedAt:"2026-12-31T09:00:00Z"}:{criteria:{},updatedAt:null});
  }
  if(p==="/members/profiles")return send(paged("profiles",profiles,15));
  if(p==="/members/search"){
    if(body.save)saved=body.criteria;
    return send({...paged("profiles",profiles,15),page:body.page});
  }
  if(p==="/members/relationships")return send({relationships:relations()});
  if(p==="/members/matches")return send(paged("profiles",profiles.map((p,i)=>({...p,...relations()[i]}))));
  if(p==="/members/favorites")return send(paged("favorites",profiles.filter(p=>favorite.has(p.matrimonyId)).map(p=>({matrimonyId:p.matrimonyId,available:true,profile:p,isFavorite:true,interest:interests.get(p.matrimonyId)}))));
  if(p.startsWith("/members/favorites/")){
    const target=p.split("/").at(-1);if(m==="PUT")favorite.add(target);else favorite.delete(target);return send({});
  }
  if(p==="/members/interests"&&m==="POST"){
    const existing=interests.get(body.matrimonyId);
    if(existing?.status==="PENDING"&&existing.direction==="SENT")return send({...existing,changed:false});
    if(existing&&!(existing.direction==="SENT"&&existing.status==="WITHDRAWN"))return send(null,409,"INTEREST_CONFLICT","An interest already exists.");
    const attempt={interestId:String(++nextInterest),status:"PENDING",direction:"SENT"};
    interests.set(body.matrimonyId,attempt);return send({...attempt,changed:true},201);
  }
  if(p==="/members/interests/sent"){
    const rows=profiles.filter(p=>interests.get(p.matrimonyId)?.direction==="SENT").map(profile=>{
      const i=interests.get(profile.matrimonyId);
      return {...i,matrimonyId:profile.matrimonyId,available:true,profile,isFavorite:favorite.has(profile.matrimonyId),canWithdraw:i.status==="PENDING"};
    }).filter(row=>u.searchParams.get("status")==="ALL"||row.status===u.searchParams.get("status"));
    return send(paged("interests",rows));
  }
  if(p==="/members/interests/received"){
    const rows=profiles.filter(p=>interests.get(p.matrimonyId)?.direction==="RECEIVED").map(profile=>{
      const i=interests.get(profile.matrimonyId);
      return {...i,matrimonyId:profile.matrimonyId,available:true,profile,isFavorite:favorite.has(profile.matrimonyId),canAccept:i.status==="PENDING",canReject:i.status==="PENDING"};
    }).filter(row=>u.searchParams.get("status")==="ALL"||row.status===u.searchParams.get("status"));
    return send(paged("interests",rows));
  }
  if(/^\/members\/interests\/\d+$/.test(p)&&m==="PATCH"){
    const target=[...interests].find(([,i])=>i.interestId===p.split("/").at(-1));
    const allowed=target?.[1].direction==="RECEIVED"?["ACCEPT","REJECT"]:["WITHDRAW"];
    if(!target||target[1].status!=="PENDING"||!allowed.includes(body.action))return send(null,409,"INTEREST_CONFLICT","An interest already exists.");
    interests.set(target[0],{...target[1],status:{WITHDRAW:"WITHDRAWN",ACCEPT:"ACCEPTED",REJECT:"REJECTED"}[body.action]});return send({});
  }
  if(p==="/members/membership")return send(currentMembership());
  if(p==="/members/membership/plans")return send({plans:[],purchaseAvailable:false});
  if(p==="/payments/options")return send({purchaseAvailable:false,environment:"disabled"});
  if(/^\/members\/profiles\/NDM\d+\/photos\/\d+$/.test(p)){
    const n=Number(p.split("/").at(-1));
    return route.fulfill({status:200,headers,contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><rect width="400" height="500" fill="'+["#f0e4e9","#e8dbd3","#e7d9df","#f2e8d7"][n]+'"/><circle cx="200" cy="160" r="60" fill="#b28298"/><path d="M65 400c0-130 270-130 270 0" fill="#b28298"/><text x="200" y="466" text-anchor="middle" font-size="20" fill="#603548">Test photo '+n+'</text></svg>'});
  }
  if(/^\/members\/profiles\/NDM\d+\/contact$/.test(p)&&m==="POST"){
    const target=p.split("/").at(-2);
    assert.deepEqual(body,{});
    if(failContact)return send(null,503,"SERVICE_UNAVAILABLE","Fixture error.");
    if(!paid||denied)return send(null,403,"PAID_MEMBERSHIP_REQUIRED","Choose an active paid membership to view contacts.");
    if(!consent)return send(null,404,"CONTACT_UNAVAILABLE","This member’s contact details are not available.");
    const newlyUnlocked=!unlocks.has(target);
    if(newlyUnlocked&&unlocks.size>=creditLimit)return send(null,403,"CONTACT_LIMIT_REACHED","You have used all contact credits in your membership.");
    unlocks.add(target);
    return send({matrimonyId:target,contacts:{mobile:phone,email},newlyUnlocked,usage:{contacts:usage()}});
  }
  if(/^\/members\/profiles\/NDM\d+$/.test(p)){
    detailId=p.split("/").at(-1);
    if(failProfile)return send(null,503,"SERVICE_UNAVAILABLE","Service temporarily unavailable.");
    const profile=profiles.find(p=>p.matrimonyId===detailId);
    return profile?send({...profile,photos:photos.map(ph=>({...ph,url:ph.url.replace(id,detailId)})),contactSharingEnabled:consent,hasPaidDetails:paid&&!denied,
      rashi:"Mithuna",nakshatra:"Ardra",gotra:"Example Gotra",kuladevaru:"Example family deity",aboutMe:"A fictional candidate used to test the member profile viewer.",physicalStatus:"No disability",weight:weightValue,weightUnit:"kg",placeOfBirth:"Example birthplace",institution:"Example college",employer:"Example employer",workLocation:"Example workplace",citizenship:"India",familyType:"Nuclear",familyLocation:"Example family city",fatherName:"Example Father",motherName:"Example Mother",fatherOccupation:"Teacher",motherOccupation:"Entrepreneur",brothersCount:"1",sistersCount:"0",marriedBrothersCount:"0",marriedSistersCount:"0",familyAbout:"Example family background",fatherBedagu:"Example A",motherBedagu:"Example B",eatingHabits:"Vegetarian",smokingHabits:"Non-smoker",drinkingHabits:"Non-drinker",languages:["Kannada","English"],
      // Deliberately unexpected sensitive values. The detail UI must never
      // blindly enumerate arbitrary fields from the candidate payload.
      email:"NEVER_RENDER_EMAIL",mobile:"NEVER_RENDER_MOBILE",dateOfBirth:"NEVER_RENDER_PRIVATE"}):send(null,404,"PROFILE_NOT_FOUND","Profile not found.");
  }
  return send(null,404);
});
const browse=()=>page.goto(base+"/dashboard/browse-profiles");
const form=page.locator(".ndm-preferred-search"),cards=page.locator(".ndm-member-card");
const dialog=page.getByRole("dialog",{name:"Full profile"});
const contactCalls=()=>calls.filter(c=>c.m==="POST"&&c.p.endsWith("/contact"));
const verifyMasked=async()=>{
  await dialog.getByRole("region",{name:"Contact details"}).waitFor();
  assert.equal(await dialog.getByText("XXXXXXXXXXXXXXXXXX",{exact:true}).count(),2);
  const raw=await dialog.innerText();
  for(const forbidden of [phone,email,"NEVER_RENDER_EMAIL","NEVER_RENDER_MOBILE","NEVER_RENDER_PRIVATE"])assert.ok(!raw.includes(forbidden),forbidden);
};
const open=async(i=0)=>{await cards.nth(i).getByRole("button",{name:"View profile",exact:true}).click();await dialog.waitFor();await verifyMasked();};
const close=async()=>{await dialog.getByRole("button",{name:"Close",exact:true}).click();await dialog.waitFor({state:"hidden"});};
const click=async(name,parent=page)=>parent.getByRole("button",{name,exact:true}).click();
const capture=async name=>{if(process.env.UI_PREVIEW_DIR)await page.screenshot({path:process.env.UI_PREVIEW_DIR+"/"+name+".png"});};
try{
  await browse(); await cards.first().waitFor();
  assert.equal(await cards.count(),3);
  assert.equal(await form.getByRole("combobox").count(),5);
  await click("Search profiles",form); await cards.first().waitFor();
  assert.deepEqual(calls.filter(c=>c.p==="/members/search").at(-1).body,{criteria:{},page:1,pageSize:12,save:true});
  await click("Show filters",form);
  await form.getByLabel("Minimum age",{exact:true}).selectOption("22");
  await form.getByLabel("Maximum age",{exact:true}).selectOption("30");
  await form.getByLabel("Minimum height",{exact:true}).selectOption("13");
  assert.equal(await form.getByLabel("Maximum height",{exact:true}).locator('option[value="42"]').count(),0);
  await form.getByLabel("Maximum height",{exact:true}).selectOption("3");
  await click("View more filters",form);
  assert.equal(await form.getByRole("combobox").count(),16);
  assert.equal(await form.getByLabel("Gender",{exact:true}).count(),0);
  assert.equal(await form.getByLabel("Star / Nakshatra",{exact:true}).count(),1);
  await form.getByLabel("Raashi",{exact:true}).selectOption("17");
  await form.getByLabel("Current city").fill("bangalore");
  await form.getByLabel("Sub-caste / community").fill("Deva-nga");
  assert.equal(await form.getByLabel("Physical status",{exact:true}).locator('option[value="50"]').count(),1);
  await form.getByLabel("Physical status",{exact:true}).selectOption("50");
  const multi=async(label,labels,term)=>{
    await form.getByRole("button",{name:label,exact:true}).click();
    const menu=form.locator(".ndm-career-popup");
    if(term)await menu.getByRole("searchbox").fill(term);
    for(const item of labels)await menu.getByRole("checkbox",{name:item,exact:true}).check();
    await menu.getByRole("button",{name:"Done",exact:true}).click();
  };
  await multi("Highest qualification",["B.E.","MBA"]);
  await multi("Course / specialization",["Computer Science","Information Science","Finance"]);
  await form.getByLabel("Employment sector",{exact:true}).selectOption("18");
  await multi("Occupation / Designation",["Software Engineer"],"Software Developer");
  await multi("Occupation / Designation",["Doctor"]);
  assert.equal(await form.getByRole("button",{name:"Remove Software Engineer",exact:true}).count(),1);
  await form.getByLabel("Native state / union territory",{exact:true}).selectOption("11");
  await form.getByLabel("Native district",{exact:true}).locator('option[value="15"]').waitFor({state:"attached"});
  await form.getByLabel("Native district",{exact:true}).selectOption("15");
  await capture("search-expanded");
  await click("View fewer filters",form);
  await click("Search profiles",form);
  await cards.first().waitFor(); await form.getByRole("button",{name:"Show filters"}).waitFor();
  const search=calls.filter(c=>c.p==="/members/search").at(-1);
  assert.deepEqual(search.body,{criteria:{ageMin:22,ageMax:30,heightMin:13,heightMax:3,physicalStatus:50,rashi:17,currentCity:"bangalore",subCommunity:"Deva-nga",educationIds:[8,22],courses:[14,21,23],employmentSector:18,occupationIds:[19,20],nativeState:11,nativeDistrict:15},page:1,pageSize:12,save:true});
  console.log("PASS empty search, compact/advanced criteria, DB masters, dependent ranges and filter payload; collapse after search");
  await capture("search-results");
  await click("Next"); await cards.first().waitFor();
  assert.equal(calls.filter(c=>c.p==="/members/search").at(-1).body.page,2);
  assert.equal(calls.filter(c=>c.p==="/members/search").at(-1).body.save,false);
  await click("Previous");await cards.first().waitFor();
  await click("Show filters",form);
  await click("Use saved search",form); await cards.first().waitFor();
  assert.equal(calls.filter(c=>c.p==="/members/search").at(-1).body.save,false);
  await click("Show filters",form);await click("Delete saved search",form);await form.getByRole("button",{name:"Delete saved search"}).waitFor({state:"hidden"});
  assert.equal(saved,null);
  await click("Reset",form);await cards.first().waitFor();
  assert.equal(await form.getByLabel("Minimum age",{exact:true}).inputValue(),"");
  console.log("PASS pagination, saved-search reuse/delete and reset retain API behavior");
  await click("By Matrimony ID",form);
  const missing=page.getByRole("dialog",{name:"Profile not found"});
  const inputId=form.getByLabel("Search by Matrimony ID",{exact:true});
  const missingId="NDM00000099";
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:900});
    await inputId.fill(missingId);
    await click("Search ID",form);
    await missing.waitFor();
    assert.equal(await missing.getByText(missingId,{exact:true}).count(),1);
    assert.equal(await missing.getByRole("button",{name:"Retry",exact:true}).count(),0);
    assert.ok(await missing.getByRole("button",{name:"Search another ID",exact:true}).isVisible());
    assert.equal(await dialog.count(),0);
    const geometry=await missing.evaluate(el=>({width:el.getBoundingClientRect().width,viewport:innerWidth,overflow:el.scrollWidth>el.clientWidth+1}));
    assert.ok(geometry.width<=480.5&&geometry.width<geometry.viewport&&!geometry.overflow);
    if(width===1440)await capture("profile-not-found-desktop");
    if(width===320)await capture("profile-not-found-mobile");
    await click("Search another ID",missing);
    await missing.waitFor({state:"hidden"});
    assert.equal(await inputId.inputValue(),missingId);
  }
  await page.setViewportSize({width:1440,height:1000});
  failProfile=true;
  await inputId.fill(id);
  await click("Search ID",form);
  const failed=page.getByRole("dialog",{name:"Unable to load profile"});
  await failed.waitFor();
  assert.equal(await missing.count(),0);
  failProfile=false;
  await click("Retry",failed);
  await verifyMasked();
  assert.equal(contactCalls().length,0);
  console.log("PASS unavailable ID uses compact responsive dialog, search again preserves ID, server failure distinct and retry opens full profile");

  assert.equal(await dialog.getByRole("link",{name:"View membership plans"}).count(),0);
  assert.equal(contactCalls().length,0);
  await click("Show phone & email",dialog);
  await dialog.getByText("Unlock contacts with a paid plan",{exact:true}).waitFor();
  await verifyMasked();
  assert.equal(contactCalls().length,1);
  assert.equal(unlocks.size,0);
  assert.equal(await dialog.getByRole("link",{name:"View membership plans"}).getAttribute("href"),"/membership-plans");
  assert.equal(await dialog.getByRole("button",{name:/View photo/}).count(),3);
  assert.equal(await dialog.getByRole("button",{name:"View photo 1"}).getAttribute("aria-pressed"),"true");
  await click("View photo 3",dialog);
  assert.equal(await dialog.getByRole("button",{name:"View photo 3"}).getAttribute("aria-pressed"),"true");
  await dialog.locator(".ndm-profile-main-photo img").waitFor();
  await dialog.getByText("Example family deity").waitFor();
  for(const field of ["Example birthplace","No disability","Example college","Example employer","Example workplace","India","Example family background","Bengaluru"])await dialog.getByText(field,{exact:true}).first().waitFor();
  assert.equal(await dialog.locator("dt").filter({hasText:/^No. of sisters$/}).locator("..").locator("dd").innerText(),"0");
  for(const forbidden of ["Example Father","Example Mother","Teacher","Entrepreneur","Example family city","Karnataka","Bengaluru Rural","0.01 kg"])assert.equal(await dialog.getByText(forbidden,{exact:true}).count(),0,forbidden);
  assert.equal(await dialog.locator("dt").filter({hasText:/^Weight$/}).count(),0);
  await capture("profile-free");
  await close();
  console.log("PASS direct ID lookup, gallery, missing weight, free detail redaction and free-member upgrade");
  await cards.first().getByRole("button",{name:"Add favorite"}).click();await cards.first().getByRole("button",{name:"Remove favorite"}).waitFor();
  await cards.first().getByRole("button",{name:"Send interest"}).click();await cards.first().getByText("Pending",{exact:true}).waitFor();
  await page.goto(base+"/dashboard/favorites");await cards.first().waitFor();assert.equal(await cards.count(),1);
  await open();await close();
  await page.goto(base+"/dashboard/matches");await cards.first().waitFor();assert.equal(await cards.count(),3);
  await open();await close();
  console.log("PASS shared cards preserve favorites, send interest, Matches and Favorites detail");
  const firstAttempt=interests.get(id).interestId;
  const goSection=async path=>{await page.goto(base+path);await cards.first().waitFor();};
  const checkStatus=async (badge,message)=>{
    await cards.first().getByText(badge,{exact:true}).waitFor();
    await cards.first().getByText(message,{exact:true}).waitFor();
    assert.equal(await cards.first().getByRole("button",{name:"Send interest"}).count(),0);
  };
  await page.goto(base+"/dashboard/interests");
  await page.getByRole("button",{name:"Sent interests",exact:true}).click();
  await checkStatus("Pending","Interest sent");
  await click("WITHDRAW",cards.first());
  await cards.first().getByText("Interest withdrawn",{exact:true}).waitFor();
  await cards.first().getByRole("button",{name:"Send interest",exact:true}).waitFor();
  for(const path of ["/dashboard/favorites","/dashboard/matches","/dashboard/browse-profiles"]){
    await goSection(path);
    await cards.first().getByRole("button",{name:"Send interest",exact:true}).waitFor({state:"visible"});
    assert.equal(await cards.first().getByText("Withdrawn",{exact:true}).count(),0);
  }
  await goSection("/dashboard/favorites");
  await cards.first().getByRole("button",{name:"Send interest",exact:true}).click();
  await checkStatus("Pending","Interest sent");
  assert.notEqual(interests.get(id).interestId,firstAttempt);
  interests.set(id,{...interests.get(id),status:"ACCEPTED"});
  for(const path of ["/dashboard/favorites","/dashboard/matches","/dashboard/browse-profiles"]){
    await goSection(path);await checkStatus("Approved","Interest approved");
  }
  await page.goto(base+"/dashboard/interests");await page.getByRole("button",{name:"Sent interests",exact:true}).click();
  await checkStatus("Approved","Interest approved");
  assert.equal(await page.getByLabel("Filter interests").locator('option[value="ACCEPTED"]').innerText(),"Approved");
  await page.getByLabel("Filter interests").selectOption("ACCEPTED");
  await checkStatus("Approved","Interest approved");
  interests.set(id,{...interests.get(id),status:"REJECTED"});
  for(const path of ["/dashboard/favorites","/dashboard/matches","/dashboard/browse-profiles"]){
    await goSection(path);await checkStatus("Rejected","Interest rejected");
  }
  interests.set(id,{...interests.get(id),status:"WITHDRAWN",direction:"RECEIVED"});
  await goSection("/dashboard/favorites");await checkStatus("Withdrawn","Interest withdrawn");
  // Recipient must not get a resend button for someone else's withdrawn request.
  interests.set(id,{...interests.get(id),direction:"SENT",status:"REJECTED"});
  console.log("PASS withdrawal, resend, fresh pending status, approved/rejected labels across lists, filter and recipient permissions");
  const beforePaid=contactCalls().length; paid=true; weightValue=65.5; await browse();await cards.first().waitFor();await open();
  await dialog.getByRole("button",{name:"Show phone & email"}).waitFor();
  assert.equal(contactCalls().length,beforePaid);
  for(const field of ["Example Father","Example Mother","Teacher","Entrepreneur","Example family city","Karnataka","Bengaluru Rural","65.5 kg"])await dialog.getByText(field,{exact:true}).first().waitFor();
  await click("Show phone & email",dialog);await dialog.getByText(phone,{exact:true}).waitFor();
  assert.equal(await dialog.getByText(email,{exact:true}).count(),1);
  await dialog.getByText("Contacts viewed",{exact:true}).waitFor();
  assert.equal(await dialog.getByText("Contacts viewed",{exact:true}).locator("..").locator("strong").innerText(),"1");
  assert.equal(await dialog.getByText("Credits remaining",{exact:true}).locator("..").locator("strong").innerText(),"0");
  assert.equal(unlocks.size,1);assert.equal(contactCalls().length,beforePaid+1);
  await capture("profile-paid");
  await click("Hide contact details",dialog);await verifyMasked();
  await click("Show phone & email",dialog);await dialog.getByText(phone,{exact:true}).waitFor();
  assert.equal(unlocks.size,1);assert.equal(contactCalls().length,beforePaid+2);
  await dialog.getByText("Already unlocked — no additional credit used.").waitFor();
  await close();await open();await click("Show phone & email",dialog);await dialog.getByText(phone,{exact:true}).waitFor();
  assert.equal(unlocks.size,1);assert.equal(contactCalls().length,beforePaid+3); await close();
  console.log("PASS paid parent names, occupations, native location and real weight; contact reveal still counts once");
  await open(1);await click("Show phone & email",dialog);
  await dialog.getByText("You have used all contact credits in your membership.",{exact:true}).waitFor();
  await dialog.getByRole("link",{name:"View membership plans"}).waitFor();
  await verifyMasked();assert.equal(unlocks.size,1);await close();
  consent=false;await open();
  assert.equal(await dialog.getByText(/Contact sharing is restricted/).count(),0);
  await click("Show phone & email",dialog);
  await dialog.getByText("Contact sharing is restricted for this profile.",{exact:true}).waitFor();
  await verifyMasked();await close();
  paid=false;await open();await click("Show phone & email",dialog);
  await dialog.getByText("Unlock contacts with a paid plan",{exact:true}).waitFor();
  assert.equal(await dialog.getByText(/Contact sharing is restricted/).count(),0);
  await verifyMasked();await close();paid=true;consent=true;
  denied=true;await open();assert.equal(await dialog.getByText("Example Father",{exact:true}).count(),0);assert.equal(await dialog.getByText("Karnataka",{exact:true}).count(),0);await click("Show phone & email",dialog);await dialog.getByRole("link",{name:"View membership plans"}).waitFor();await verifyMasked();await close();denied=false;
  failContact=true;await open();await click("Show phone & email",dialog);
  await dialog.getByText("Unable to check contact access. Please try again.",{exact:true}).waitFor();
  await verifyMasked();failContact=false;
  await click("Show phone & email",dialog);await dialog.getByText(phone,{exact:true}).waitFor();await close();
  console.log("PASS quota exhausted, restricted sharing checked only on click, unpaid/expired upgrade, contact API retries; no disclosure");
  for(const width of [1920,1440,1024,768,430,390,320]){
    await page.setViewportSize({width,height:900});
    await browse();await cards.first().waitFor();
    const over=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
    assert.equal(over,false,"Page overflow "+width);
    const cols=await page.locator(".ndm-member-cards").evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(" ").length);
    assert.equal(cols,width>1200?4:width>1000?3:width>680?2:1);
    const cardGeometry=await cards.evaluateAll(elements=>elements.map(e=>({
      photoHeight:e.querySelector(".ndm-member-card-photo").getBoundingClientRect().height,
      overflow:e.scrollWidth>e.clientWidth+1,
      bodyOverflow:e.querySelector(".ndm-member-card-body").scrollWidth>e.querySelector(".ndm-member-card-body").clientWidth+1,
      height:e.getBoundingClientRect().height,
    })));
    assert.ok(cardGeometry.every(g=>g.photoHeight<=210.5&&!g.overflow&&!g.bodyOverflow),JSON.stringify(cardGeometry));
    if(width===1440)assert.ok(cardGeometry.every(g=>g.height<430),JSON.stringify(cardGeometry));
    await open();
    const geom=await dialog.evaluate(e=>({outer:e.scrollWidth>e.clientWidth+1,body:e.querySelector(".ndm-dialog-body").scrollWidth>e.querySelector(".ndm-dialog-body").clientWidth+1}));
    assert.ok(!geom.outer&&!geom.body,"Dialog overflow "+width+JSON.stringify(geom));
    if(width===390)await capture("profile-mobile");
    await page.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});
    if(width===390)await capture("browse-mobile");
  }
  console.log("PASS responsive cards and modal at 320–1920px, Escape close");
  // Independent incoming requests for shared-card actions, starting with a
  // clean fixture to avoid rewriting prior terminal interests via an API.
  interests.clear();
  for(const [i,profile] of profiles.entries()){
    interests.set(profile.matrimonyId,{interestId:String(12+i),direction:"RECEIVED",status:"PENDING"});
    favorite.add(profile.matrimonyId);
  }
  await page.setViewportSize({width:1440,height:1000});
  for(const path of ["/dashboard/browse-profiles","/dashboard/matches","/dashboard/favorites","/dashboard/interests"]){
    await goSection(path);
    await checkStatus("Pending","Interest received");
    for(const card of await cards.all()){
      assert.equal(await card.getByRole("button",{name:"ACCEPT",exact:true}).count(),1);
      assert.equal(await card.getByRole("button",{name:"REJECT",exact:true}).count(),1);
      assert.equal(await card.getByRole("button",{name:"Send interest",exact:true}).count(),0);
    }
  }
  await capture("compact-incoming-cards");
  await cards.first().hover();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector(".ndm-member-card")).transform!=="none");
  await page.emulateMedia({reducedMotion:"reduce"});
  assert.equal(await cards.first().evaluate(e=>getComputedStyle(e).transform),"none");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.mouse.move(0,0);
  await page.setViewportSize({width:320,height:900});
  const compact=await cards.first().evaluate(e=>({width:e.clientWidth,overflow:e.scrollWidth>e.clientWidth+1,buttons:[...e.querySelectorAll(".ndm-member-card-interest-actions button")].map(b=>({width:b.getBoundingClientRect().width,top:b.getBoundingClientRect().top}))}));
  assert.ok(!compact.overflow&&compact.buttons.length===2&&compact.buttons.every(b=>b.width>80)&&compact.buttons[0].top===compact.buttons[1].top,JSON.stringify(compact));
  await capture("compact-incoming-mobile");
  await click("ACCEPT",cards.first());await checkStatus("Approved","Interest approved");
  assert.equal(calls.filter(c=>c.p==="/members/interests/12").at(-1).body.action,"ACCEPT");
  assert.equal(await cards.first().getByRole("button",{name:"REJECT",exact:true}).count(),0);
  await page.setViewportSize({width:1440,height:1000});
  await goSection("/dashboard/browse-profiles");
  await cards.nth(1).getByRole("button",{name:"REJECT",exact:true}).click();
  await cards.nth(1).getByText("Interest rejected",{exact:true}).waitFor();
  assert.equal(calls.filter(c=>c.p==="/members/interests/13").at(-1).body.action,"REJECT");
  await goSection("/dashboard/favorites");
  await checkStatus("Approved","Interest approved");
  await cards.nth(1).getByText("Interest rejected",{exact:true}).waitFor();
  assert.equal(await cards.nth(1).getByRole("button",{name:"Send interest",exact:true}).count(),0);
  await click("ACCEPT",cards.nth(2));
  await cards.nth(2).getByText("Interest approved",{exact:true}).waitFor();
  assert.equal(calls.filter(c=>c.p==="/members/interests/14").at(-1).body.action,"ACCEPT");
  console.log("PASS compact card dimensions, hover zoom, reduced motion, and received-interest actions on all lists");
  assert.deepEqual(errors,[]);
  console.log("ALL MEMBER DISCOVERY BROWSER CHECKS PASSED");
}finally {await browser.close();}
