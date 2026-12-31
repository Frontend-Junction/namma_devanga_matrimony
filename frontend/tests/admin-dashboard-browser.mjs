// Dedicated admin UI contract smoke test; mocked responses only. No real DB/gateway.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const base=process.env.UI_TEST_URL||"http://127.0.0.1:5173";
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
const page=await browser.newPage({viewport:{width:1600,height:950}});
const calls=[],errors=[];
page.on("pageerror",e=>errors.push(e.message));
page.on("dialog",d=>d.accept());
let signedIn=false,approved=false,accountStatus="ACTIVE",closureStatus="PENDING",enquiryStatus="NEW";
const root="/nammaDevanaga-adminDashboard",id="NDM00000001",op="/admin/operations";
const user={userId:"1",role:"ADMIN",email:"admin@example.test"};
const profile={matrimonyId:id,fullName:"Fictional Applicant",approvalStatus:"PENDING",gender:"Female",caste:"Devanga",currentCity:"Bengaluru",createdAt:"2026-12-30"};
const orderId="ndm_"+"a".repeat(32);
let plan={planCode:"UNTIL_MARRIED",displayName:"Till you marry",pricePaise:299900,priceInr:2999,validityType:"UNTIL_MARRIED",validityLabel:"Till you marry",durationMonths:null,contactLimit:350,relationshipManager:true,description:{intro:"Plan description",highlights:["Benefit"]},badgeText:null,isPublished:true,sortOrder:40,catalogVersion:"1"};
const sub={subscriptionId:"11",matrimonyId:id,planName:plan.displayName,amountPaise:299900,contactUsage:{used:1,limit:350},startsAt:"2026-12-30",endsAt:null,status:"ACTIVE"};
const order={orderId,matrimonyId:id,planName:plan.displayName,amountPaise:299900,accountCode:"TEST",createdAt:"2026-12-30",status:"PAID"};
const enquiry={enquiryId:"21",fullName:"Fictional Sender",email:"sender@example.test",enquiryType:"registration",message:"Fictional message",createdAt:"2026-12-30"};
await page.route("**/api/v1/**",async route=>{
 const req=route.request(),u=new URL(req.url()),p=u.pathname.slice(7),m=req.method();
 const body=req.headers()["content-type"]?.includes("application/json")?req.postDataJSON():null;
 calls.push({p,m,body,query:u.search});
 const headers={"access-control-allow-origin":base,"access-control-allow-credentials":"true","access-control-allow-headers":"x-ndm-client,authorization,content-type","access-control-allow-methods":"GET,POST,PATCH,PUT,OPTIONS"};
 const reply=(data,status=200)=>route.fulfill({status,headers,contentType:"application/json",body:JSON.stringify(status>=400?{success:false,message:"Unable to complete this request.",code:"ACCOUNT_EXISTS"}:{success:true,data})});
 const items=(rows)=>reply({items:rows,nextCursor:null});
 if(m==="OPTIONS")return route.fulfill({status:204,headers});
 if(p==="/auth/admin/login-policy")return reply({requiresTotp:false});
 if(p==="/auth/refresh")return signedIn?reply({accessToken:"fixture",user}):reply(null,401);
 if(p==="/auth/admin/login"){signedIn=true;return reply({accessToken:"fixture",user});}
 if(p==="/auth/logout"){signedIn=false;return reply({});}
 if(p===op+"/dashboard")return reply({calculatedAt:"2026-12-30",metrics:{profiles:{total:1,pending:approved?0:1,approved:approved?1:0,rejected:0},subscriptions:{active:1},payments:{paid:1}}});
 if(p===op+"/dashboard/refresh"&&m==="POST")return reply({refreshed:true});
 if(p==="/admin/profiles"){
  const rows=approved&&u.searchParams.get("status")==="PENDING"?[]:[{...profile,approvalStatus:approved?"APPROVED":"PENDING",accountStatus}];
  return reply({profiles:rows,page:1,pageSize:20,total:rows.length});
 }
 if(p==="/admin/profiles/"+id)return reply({...profile,approvalStatus:approved?"APPROVED":"PENDING",accountStatus,values:{fullName:profile.fullName},labels:{},photos:[],contacts:{},history:[]});
 if(p==="/admin/profiles/"+id+"/review"&&m==="PATCH"){approved=body.decision==="APPROVED";return reply({approvalStatus:"APPROVED",notificationQueued:true});}
 if(p===op+"/members/"+id+"/status"&&m==="PATCH"){accountStatus=body.status;return reply({accountStatus});}
 if(p===op+"/subscriptions")return items([sub]);
 if(p===op+"/plans")return reply({plans:[plan]});
 if(p===op+"/plans/UNTIL_MARRIED"&&m==="PUT"){plan={...plan,displayName:body.displayName,catalogVersion:"2"};return reply(plan);}
 if(p===op+"/closure-requests")return items([{requestId:"12",subscriptionId:"11",matrimonyId:id,reason:"MARRIED",createdAt:"2026-12-30",status:closureStatus}]);
 if(p===op+"/closure-requests/12"&&m==="PATCH"){closureStatus=body.decision;return reply({status:closureStatus,automaticRefund:false});}
 if(p===op+"/orders")return items([order]);
 if(p===op+"/orders/"+orderId)return reply({...order,transactions:[{transactionId:"tx-fixture",status:"SUCCESS",amountPaise:299900}],refund:null,settlements:[{settlementId:"st-fixture",transactionId:"tx-fixture",status:"SUCCESS",netPaise:299900}]});
 if(p===op+"/audit")return items([{auditId:"1",adminUserId:"1",action:"PROFILE_REVIEW",reference:id,details:{newStatus:"APPROVED"},createdAt:"2026-12-30"}]);
 if(p==="/admin/enquiries")return items([{...enquiry,status:enquiryStatus}]);
 if(p==="/admin/enquiries/21/resolve"&&m==="PATCH"){enquiryStatus="RESOLVED";return reply({status:"RESOLVED"});}
 if(p==="/admin/accounts"&&m==="POST")return reply({role:"ADMIN",email:body.email},201);
 return reply(null,404);
});
const visible=async t=>page.getByText(t,{exact:true}).filter({visible:true}).first().waitFor({timeout:12000});
const click=async name=>page.getByRole("button",{name,exact:true}).first().click();
const nav=async name=>page.getByRole("link",{name,exact:true}).click();
const has=(m,p,body)=>assert(calls.some(c=>c.m===m&&c.p===p&&(body===undefined||JSON.stringify(c.body)===JSON.stringify(body))),m+" "+p);
let passed=0;
async function check(name,fn){await fn();passed++;console.log("PASS "+name);}
try{
 await check("Admin login and overview fetch",async()=>{
  await page.goto(base+root);await page.getByLabel("Email address").fill(user.email);
  await page.locator('input[autocomplete="current-password"]').fill("FictionalPassword123!");
  await click("Secure login");await visible("Dashboard Overview");await visible("Fictional Applicant");
  has("POST","/auth/admin/login");has("GET",op+"/dashboard");
  await Promise.all([page.waitForResponse(r=>r.url().endsWith(op+"/dashboard")&&r.request().method()==="GET"),click("Refresh")]);
  has("POST",op+"/dashboard/refresh",{});
 });
 await check("Review approval and current list",async()=>{
  await nav("Profile Reviews");await visible("Fictional Applicant");await click("Review");await click("Approve profile");
  await visible("Profile approved successfully. The member can now sign in if their account is eligible.");await visible("No profiles found.");
  has("PATCH","/admin/profiles/"+id+"/review",{decision:"APPROVED",reason:null});
 });
 await check("All Profiles search and suspension",async()=>{
  await nav("All Profiles");await visible("Fictional Applicant");await page.getByRole("textbox",{name:"Matrimony ID"}).fill(id);await click("Search");
  await visible("Fictional Applicant");await click("View");await page.getByLabel("Reason for changing account status").fill("Fictional review");await click("Suspend account");await visible("Member account suspended.");
  has("PATCH",op+"/members/"+id+"/status",{expectedStatus:"ACTIVE",status:"SUSPENDED",reason:"Fictional review"});
 });
 await check("Subscriptions, plan editing and closure",async()=>{
  await nav("Memberships");await visible("Till you marry");has("GET",op+"/subscriptions");
  await click("Plans");await visible("Till you marry");await click("Edit plan");await page.getByLabel("Plan name").fill("Updated fixture plan");await click("Save plan configuration");await visible("Updated fixture plan");has("PUT",op+"/plans/UNTIL_MARRIED");
  await click("Closures");await visible("MARRIED");await click("Review");await page.getByLabel("Review note").fill("Fictional closure");await click("Approve closure");await visible("APPROVED");has("PATCH",op+"/closure-requests/12",{decision:"APPROVED",note:"Fictional closure"});
 });
 await check("Payment order detail and settlement",async()=>{
  await nav("Transactions");await visible(orderId);await click("View");await visible("Payment order details");await visible("Settlement references");await visible("st-fixture");has("GET",op+"/orders/"+orderId);await page.getByRole("button",{name:"Close",exact:true}).click();
 });
 await check("Audit entry detail",async()=>{
  await nav("Audit & Activity");await visible("PROFILE REVIEW");await click("View");await visible("Audit record");has("GET",op+"/audit");await page.getByRole("button",{name:"Close",exact:true}).click();
 });
 await check("Contact enquiry resolution",async()=>{
  await nav("Contact Enquiries");await visible("Fictional Sender");await click("View");await click("Mark resolved");await visible("RESOLVED");has("PATCH","/admin/enquiries/21/resolve",{});
 });
 await check("Authorized administrator creation",async()=>{
  await nav("Create administrator");await page.getByLabel("Email address").fill("second@example.test");await page.locator('input[autocomplete="new-password"]').nth(0).fill("FictionalPassword123!");await page.locator('input[autocomplete="new-password"]').nth(1).fill("FictionalPassword123!");await click("Create administrator");await visible("Administrator created");has("POST","/admin/accounts");
  await nav("Back to dashboard");
 });
 await check("Logout then administrator login screen",async()=>{await click("Logout");await visible("Administrator login");has("POST","/auth/logout");});
 assert.deepEqual(errors,[]);console.log(passed+" admin browser checks passed; no uncaught page errors.");
}catch(e){console.error("Current URL:",page.url(),"Visible text:",(await page.locator("body").innerText()).slice(0,1000));throw e;}
finally{await browser.close();}
