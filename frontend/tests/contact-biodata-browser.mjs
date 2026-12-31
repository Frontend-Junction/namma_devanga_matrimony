// Focused browser regression with contract-shaped mock APIs, no real user data.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {sections} from '../src/integration/profileSchema.js';
const base=process.env.UI_TEST_URL||'http://127.0.0.1:5173';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[],submitted=[];
page.on('pageerror',e=>errors.push(e.message));
const groups={};let id=1;
for(const s of sections.flat().filter(x=>x.group&&!x.parent)){
 if(!groups[s.group])groups[s.group]=[{id:id++,label:'Test '+s.group,code:s.group==='genders'?'MALE_GROOM':'SAMPLE',numericValue:0,requiresOther:false}];
}
try{
 await page.route('**/api/v1/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname.slice(7),method=req.method();
  const headers={'access-control-allow-origin':base,'access-control-allow-credentials':'true','access-control-allow-headers':'x-ndm-client,authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
  if(method==='OPTIONS')return route.fulfill({status:204,headers});
  let data=null,status=200;
  if(path==='/masters')data=groups;
  else if(path==='/auth/refresh')status=401;
  else if(path==='/contact'&&method==='POST'){submitted.push(req.postDataJSON());data={enquiryId:'101'};status=201;}
  else if(path.endsWith('/districts')||path.endsWith('/courses'))data={options:[{id:999,label:'Test dependent option'}]};
  else if(path==='/otp/session')data={registrationToken:'a'.repeat(43)};
  else if(path==='/otp/send')data={simulated:true,resendAfterSeconds:60,expiresInSeconds:300};
  else if(path==='/otp/verify')data={verified:true,simulated:true};
  else status=404;
  return route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(status<400?{success:true,data}:{success:false,message:'Test endpoint unavailable.'})});
 });
 await page.goto(base+'/#create-biodata');
 const wizard=page.locator('.ndm-wizard');
 await wizard.locator('#bio-rashi option').nth(1).waitFor({state:'attached'});
 const ids=['rashi','nakshatra','gotra','kuladevaru','kujaDosham'];
 for(let i=0;i<ids.length-1;i++){
  assert.equal(await page.evaluate(([a,b])=>!!(document.getElementById('bio-'+a).compareDocumentPosition(document.getElementById('bio-'+b))&Node.DOCUMENT_POSITION_FOLLOWING),ids.slice(i,i+2)),true);
 }
 console.log('PASS heritage order: Raashi, Nakshatra, Gotra, family deity, Kuja Dosham');
 await wizard.getByRole('button',{name:'Next →'}).click();
 const mandatory=['rashi','eatingHabits','smokingHabits','drinkingHabits'];
 for(const key of mandatory)assert.equal(await wizard.locator('#bio-error-'+key).innerText(),'This field is required.');
 assert.equal(await wizard.locator('#bio-error-nakshatra').count(),0);
 console.log('PASS step validation rejects all four missing values; Nakshatra optional');
 const sel=async key=>{await wizard.locator('#bio-'+key+' option').nth(1).waitFor({state:'attached'});await wizard.locator('#bio-'+key).selectOption({index:1});};
 await sel('rashi');
 for(const key of mandatory.slice(1))await wizard.locator('input[name="'+key+'"]').first().check();
 await wizard.getByRole('button',{name:'Next →'}).click();
 for(const key of mandatory)assert.equal(await wizard.locator('#bio-error-'+key).count(),0);
 console.log('PASS valid selections clear required validation');
 const contact=page.locator('form').filter({has:page.locator('#enquiryType')});
 await contact.locator('#fullName').fill('Fictional Tester');await contact.locator('#mobile').fill('9000000009');
 await contact.locator('#enquiryType').selectOption('registration');await contact.locator('#message').fill('A fictional support message for testing the contact form.');
 await contact.locator('#consent').check();
 await contact.locator('#email').fill('invalid');
 await contact.getByRole('button',{name:'Send Message'}).click();
 assert.equal(submitted.length,0);assert.equal(await contact.locator('#email-error').innerText(),'Please enter a valid email address.');
 console.log('PASS invalid optional email prevented before API submission');
 await contact.locator('#email').fill('');
 await contact.getByRole('button',{name:'Send Message'}).click();
 await contact.getByRole('status').getByText('Your enquiry was received. Reference: 101').waitFor();
 assert.equal(submitted.length,1);assert.equal(submitted[0].email,null);assert.equal(await contact.locator('#fullName').inputValue(),'');
 console.log('PASS blank email sends SQL-null shaped request and success resets the form');
 assert.deepEqual(errors,[]);
 console.log('ALL FOCUSED BROWSER CHECKS PASSED');
}finally{await browser.close();}
