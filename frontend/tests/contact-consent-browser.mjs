// Dedicated registration regression. Uses mocked OTPs and registration only.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {sections} from "../src/integration/profileSchema.js";
const base=process.env.UI_TEST_URL||"http://127.0.0.1:5173";
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
const values={fullName:"Fictional Member",dateOfBirth:"1995-01-01",timeOfBirth:"unknown",placeOfBirth:"Bengaluru",currentCity:"Bengaluru",aboutMe:"A fictional test profile, used only for automated contact consent registration checks.",email:"member@example.test",mobile:"9876543210",nativeDistrict:701,course:801,weight:"0.01"};
let optionId=1;
const masters={};
for(const s of sections.flat().filter(x=>x.group&&!x.parent)){
  if(!masters[s.group])masters[s.group]=[{id:optionId++,label:"Example "+s.group,code:s.group==="genders"?"MALE_GROOM":s.group==="employmentStatuses"?"EMPLOYED":s.group==="weightUnits"?"KG":"SAMPLE",numericValue:0,requiresOther:false}];
  if(s.kind==="master"&&(s.required||s.key==="occupationId"))values[s.key]=masters[s.group][0].id;
}
try {
 for(const optIn of [false,true]){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(12000);
  const errors=[],submitted=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(v=>{
    if(!sessionStorage.getItem("consent-fixture-initialized")){
      sessionStorage.setItem("consent-fixture-initialized","1");
      sessionStorage.setItem("ndm.biodata-draft.v1",JSON.stringify({version:1,savedAt:Date.now(),values:v}));
    }
  },values);
  await page.route("**/api/v1/**",async route=>{
    const req=route.request(),p=new URL(req.url()).pathname.slice(7),method=req.method();
    const headers={"access-control-allow-origin":base,"access-control-allow-credentials":"true","access-control-allow-headers":"x-ndm-client,authorization,content-type","access-control-allow-methods":"GET,POST,OPTIONS"};
    if(method==="OPTIONS")return route.fulfill({status:204,headers});
    let data=null,status=200;
    if(p==="/auth/refresh")status=401;
    else if(p==="/masters")data=masters;
    else if(p.endsWith("/districts"))data={options:[{id:701,label:"Example district"}]};
    else if(p.endsWith("/courses"))data={options:[{id:801,label:"Example course"}]};
    else if(p==="/otp/session")data={registrationToken:"a".repeat(43)};
    else if(p==="/otp/send")data={simulated:true,resendAfterSeconds:60,expiresAt:new Date(Date.now()+300000).toISOString()};
    else if(p==="/otp/verify")data={verified:true,verificationMode:"DEV",realContactVerified:false};
    else if(p==="/biodata/register"){
      submitted.push(req.postData());
      data={matrimonyId:"NDM00000001",approvalStatus:"PENDING"};status=201;
    }else status=404;
    return route.fulfill({status,headers,json:status<400?{success:true,data}:{success:false,code:"FIXTURE_ERROR",message:"Fixture endpoint unavailable"}});
  });
  await page.goto(base+"/#create-biodata");
  const w=page.locator(".ndm-wizard");
  await w.locator("#bio-nativeDistrict option[value='701']").waitFor({state:"attached"});
  const weight=w.locator("#bio-weight");
  assert.equal(await weight.inputValue(),"");
  assert.equal(await weight.getAttribute("type"),"text");
  if(optIn)await weight.fill("65.5");
  for(const channel of ["mobile","email"]){
    const field=w.locator(".bio-contact").filter({has:page.locator("#bio-"+channel)});
    await field.getByRole("button",{name:"Send OTP",exact:true}).click();
    await field.getByLabel(channel+" OTP").fill("123456");
    await field.getByRole("button",{name:"Verify OTP"}).click();
    await field.getByText("Verified (development)",{exact:true}).waitFor();
  }
  await w.getByRole("button",{name:"Photo & submit",exact:true}).click();
  await w.locator("#bio-contact-sharing-consent").waitFor();
  assert.equal(await w.locator("#bio-contact-sharing-consent").isChecked(),false);
  if(optIn)await w.locator("#bio-contact-sharing-consent").check();
  assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.getItem("ndm.biodata-draft.v1")).values.contactSharingConsent),undefined);
  await w.locator("input[type=file]").setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Vb8sAAAAASUVORK5CYII=","base64")});
  await w.locator("#bio-password").fill("TestingPassword123");
  await w.locator("#bio-confirmPassword").fill("TestingPassword123");
  await w.locator("#bio-consent").check();
  await w.getByRole("button",{name:"Finish biodata →"}).click();
  await page.getByText("Biodata submitted successfully",{exact:true}).waitFor();
  assert.equal(submitted.length,1);
  assert.match(submitted[0],new RegExp('"contactSharingConsent":'+optIn));
  if(optIn)assert.match(submitted[0],/"weight":"65.5"/);
  else assert.doesNotMatch(submitted[0],/"weight(?:Unit)?":/);
  assert.deepEqual(errors,[]);
  console.log("PASS registration with explicit opt-in = "+optIn+"; consent not draft-persisted");
  await page.close();
 }
}finally{await browser.close()}
