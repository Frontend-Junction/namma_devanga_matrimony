import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateBiodata} from '../src/modules/biodata/biodata.validation.js';
import {resolveMasters} from '../src/modules/biodata/biodata.masters.js';
import {parseEdit,parseCriteria,resolveCriteria} from '../src/modules/members/member.validation.js';
import {buildSearch} from '../src/modules/members/member.repository.js';
import {buildMatch} from '../src/modules/social/social.repository.js';
const sample=JSON.parse(readFileSync(new URL('../examples/biodata-registration.json',import.meta.url)));
const day=new Date('2026-12-31T12:00:00Z');
const make=over=>validateBiodata(JSON.stringify({...sample,...over}),1,day);
function masters(){return {async query(sql,args){
 if(sql.includes('qualification_id=ANY'))return {rows:args[1].includes(10)&&[20,21].includes(args[0])?[{id:args[0],code:'COURSE',requires_other:false}]:[]};
 const value=args[0],table=sql.split(' FROM ')[1]?.split(' WHERE ')[0];
 if(table==='shared.qualifications'&&value===99)return {rows:[{id:99,code:'OTHER',name:'Other qualification',requires_other:true}]};
 if(table==='shared.occupations'){
   if(value===999)return {rows:[]};
   return {rows:[{id:value,code:value===33?'OTHER':'OCCUPATION',name:value===31?'Software Engineer':'Doctor',requires_other:value===33}]};
 }
 const numeric=/^\d+$/.test(String(value))?Number(value):/^\d+ ft/.test(String(value))?Number(value.split(' ')[0])*12+Number(value.split(' ')[2]):null;
 return {rows:[{id:typeof value==='number'?value:value==='English'?2:1,code:value==='Employed'?'EMPLOYED':value==='Male (Groom)'?'MALE_GROOM':'VALUE',name:String(value),numeric_value:numeric,requires_other:value==='Other'}]};
}}}
test('qualification and course required for registration AND edit, even when Other is used',()=>{
 for(const key of ['education','course']){
  assert.throws(()=>make({[key]:''}),new RegExp(key));
  const v={...sample,[key]:''};
  for(const k of ['email','mobile','password','confirmPassword','consent','primaryPhotoIndex'])delete v[k];
  assert.throws(()=>parseEdit(JSON.stringify({revision:'1',biodata:v,photoOrder:[{photoId:'1'}],primaryPhotoIndex:0,consent:true}),0,day),new RegExp(key));
 }
});
test('occupation master title is authoritative; partner occupation/course lists resolved; invalid/duplicate IDs rejected',async()=>{
 const out=await resolveMasters(masters(),make({occupationId:31,occupation:'Untrusted title',partnerOccupations:[31,32],partnerQualifications:[10],partnerCourses:[20,21],partnerOccupation:'legacy'}));
 assert.equal(out.fields.member_education.occupation,'Software Engineer');
 assert.equal(out.fields.member_education.occupation_id,31);
 assert.deepEqual(out.fields.member_partner_preferences.partner_occupation_ids,[31,32]);
 assert.deepEqual(out.fields.member_partner_preferences.partner_course_ids,[20,21]);
 assert.equal(out.fields.member_partner_preferences.partner_occupation,null);
 for(const v of [{occupationId:999},{partnerOccupations:[31,31]},{partnerOccupations:[999]},{occupationId:33},{partnerOccupations:[33]}])await assert.rejects(resolveMasters(masters(),make(v)));
 const custom=await resolveMasters(masters(),make({occupationId:33,occupationIdOther:'Custom weaving design role',partnerOccupations:[31,33],partnerOccupationsOther:'Weaver'}));
 assert.equal(custom.fields.member_education.occupation,'Custom weaving design role');
 assert.equal(custom.fields.member_partner_preferences.partner_occupations_other,'Weaver');
});
test('canonical multi-list search uses OR within lists, AND across categories, optional custom Other',async()=>{
 const criteria=parseCriteria({education:10,courses:[20,21],occupationIds:[31,33],occupationIdsOther:'weaver',employmentSector:7});
 const lookup=async(db,group,id,key,parent)=>{if(group==='courses')assert.equal(parent,10);return {id,requires_other:id===33};};
 const resolved=await resolveCriteria({},criteria,lookup);
 assert.deepEqual(resolved.canonical,{education:10,employmentSector:7,courses:[20,21],occupationIds:[31,33],occupationIdsOther:'weaver'});
 const sql=buildSearch({profile_id:'1'},'development',{...resolved,flexibleText:true});
 assert.match(sql.where,/e.course_id=ANY/);assert.match(sql.where,/e.employment_sector_id=/);assert.match(sql.where,/shared.occupations/);
 assert.ok(sql.args.some(x=>Array.isArray(x)&&x.length===2&&x[0]===31));
 assert.ok(sql.args.includes('weaver'));assert.ok(!sql.where.includes('weaver'));
 const match=buildMatch({profile_id:'1'},'development',{partner_course_ids:[20,21],partner_occupation_ids:[31,32],partner_occupation:'legacy'});
 assert.ok(match.fields.includes('occupations'));assert.ok(match.fields.includes('courses'));assert.ok(!match.args.includes('legacy'));
});
test('bad list, mismatched parent, Other text, or conflicting single/list course rejected',async()=>{
 for(const raw of [{courses:[1]},{education:1,course:2,courses:[2]},{occupationIds:[1,1]},{occupationIds:[0]},{occupationIds:['1']},{occupationIds:Array.from({length:31},(_,i)=>i+1)},{occupationIdsOther:'test'},{occupationIds:[1],occupationIdsOther:'---'}])assert.throws(()=>parseCriteria(raw));
 await assert.rejects(resolveCriteria({},parseCriteria({occupationIds:[1],occupationIdsOther:'x'}),async()=>({id:1,requires_other:false})));
});

test('multi-qualification browsing validates course union and preserves legacy single qualification API',async()=>{
 const criteria=parseCriteria({educationIds:[10,11],courses:[20,21],occupationIds:[31,32]});
 const lookup=async(db,group,id,key,parent)=>{
  if(group==='courses')assert.deepEqual(parent,[10,11]);
  return {id,requires_other:false};
 };
 const resolved=await resolveCriteria({},criteria,lookup);
 assert.deepEqual(resolved.canonical,criteria);
 const {where,args}=buildSearch({profile_id:'1'},'development',resolved);
 assert.match(where,/shared\.qualification_course_links/);
 assert.match(where,/wanted\.id=ANY/);assert.match(where,/e\.course_id=ANY/);
 assert.ok(args.some(x=>Array.isArray(x)&&x.join(',')==='10,11'));
 for(const raw of [{education:10,educationIds:[11]},{educationIds:[10,10]},{educationIds:[10],course:20},{educationIdsOther:'Other'}])assert.throws(()=>parseCriteria(raw));
});
test('free-text career details are validated independently of master titles',async()=>{
 const parsed=make({occupationId:31,educationDetail:'  BE Computer Science  ',occupationDetail:'  Senior Software Developer  '});
 const out=await resolveMasters(masters(),parsed);
 assert.equal(out.fields.member_education.education_detail,'BE Computer Science');
 assert.equal(out.fields.member_education.occupation_detail,'Senior Software Developer');
 assert.equal(out.fields.member_education.occupation,'Software Engineer');
 assert.throws(()=>make({occupationDetail:'x'.repeat(151)}));
 assert.throws(()=>make({educationDetail:'x'.repeat(181)}));
});

test('Other preferred qualification text may be omitted; personal Other still requires text',async()=>{
 const out=await resolveMasters(masters(),make({partnerQualification:null,partnerQualifications:[99],partnerRashi:5,partnerNakshatra:6}));
 assert.deepEqual(out.fields.member_partner_preferences.partner_qualification_ids,[99]);
 assert.equal(out.fields.member_partner_preferences.partner_qualifications_other,null);
 assert.equal(out.fields.member_partner_preferences.partner_rashi_id,5);
 assert.equal(out.fields.member_partner_preferences.partner_nakshatra_id,6);
 const legacy=await resolveMasters(masters(),make({partnerQualification:99,partnerQualificationOther:''}));
 assert.equal(legacy.fields.member_partner_preferences.partner_qualification_other,null);
 await assert.rejects(resolveMasters(masters(),make({education:99})),/educationOther/);
});
