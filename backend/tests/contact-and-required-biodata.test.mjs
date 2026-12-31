import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseContactEnquiry} from '../src/modules/contact/contact.validation.js';
import {validateBiodata} from '../src/modules/biodata/biodata.validation.js';
import {parseEdit} from '../src/modules/members/member.validation.js';
const contact={fullName:'Fictional Tester',mobile:'9000000009',enquiryType:'registration',message:'Fictional enquiry for testing.',consent:true};
for(const [name,email] of [['missing',undefined],['null',null],['empty',''],['whitespace','   ']]){
 test('Contact allows '+name+' optional email',()=>{
  const input={...contact};if(email!==undefined)input.email=email;
  const result=parseContactEnquiry(input);
  assert.equal(result.email,null);assert.equal(result.mobile,'+919000000009');
 });
}
test('Contact normalizes valid supplied email',()=>assert.equal(parseContactEnquiry({...contact,email:'  Test@Example.test  '}).email,'test@example.test'));
test('Contact rejects invalid supplied email with safe message',()=>{
 for(const email of ['bad-email',123,'bad@','ab\0@example.test','a'.repeat(254)+'@example.test'])assert.throws(()=>parseContactEnquiry({...contact,email}),/valid email address/);
});
test('Contact still requires valid name, mobile, type, message, consent; rejects unknown fields',()=>{
 for(const [key,value] of [['fullName',' '],['mobile','1234567890'],['enquiryType','unsupported'],['message','short'],['consent',false],['status','RESOLVED']]){
  assert.throws(()=>parseContactEnquiry({...contact,[key]:value}),e=>e.status===400&&e.code==='INVALID_CONTACT_INPUT');
 }
});
const fixture=JSON.parse(readFileSync(new URL('../examples/biodata-registration.json',import.meta.url),'utf8'));
const day=new Date('2026-12-30T10:00:00Z');
const registration=values=>validateBiodata(JSON.stringify(values),1,day);
function edit(values){
 const v={...values};for(const k of ['email','mobile','password','confirmPassword','primaryPhotoIndex','consent'])delete v[k];
 return parseEdit(JSON.stringify({revision:'1',biodata:v,photoOrder:[{photoId:'1'}],primaryPhotoIndex:0,consent:true}),0,day);
}
for(const key of ['rashi','eatingHabits','smokingHabits','drinkingHabits']){
 test(key+' is required at registration and profile edit',()=>{
  for(const value of [undefined,null,'','   ']){
   const v={...fixture,[key]:value};
   assert.throws(()=>registration(v),new RegExp(key));
   assert.throws(()=>edit(v),new RegExp(key));
  }
 });
}
test('Nakshatra, other heritage fields and partner lifestyle preferences remain optional',()=>{
 const v={...fixture,nakshatra:'',kujaDosham:'',gotra:'',kuladevaru:'',partnerEatingHabits:'',partnerSmokingHabits:'',partnerDrinkingHabits:''};
 assert.ok(registration(v));assert.ok(edit(v));
});
