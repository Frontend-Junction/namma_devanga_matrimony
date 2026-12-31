import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sections} from '../src/integration/profileSchema.js';
test('personal Raashi and all lifestyle choices required; Nakshatra optional',()=>{
 const schema=Object.fromEntries(sections.flat().map(s=>[s.key,s]));
 for(const key of ['rashi','eatingHabits','smokingHabits','drinkingHabits'])assert.equal(schema[key].required,true);
 for(const key of ['nakshatra','gotra','kuladevaru','kujaDosham','partnerEatingHabits','partnerSmokingHabits','partnerDrinkingHabits'])assert.notEqual(schema[key].required,true);
});

test('qualification and course mandatory; career dropdowns and optional partner lists',()=>{
 const schema=Object.fromEntries(sections.flat().map(s=>[s.key,s]));
 for(const key of ['education','course'])assert.equal(schema[key].required,true);
 for(const key of ['education','course','employmentSector','occupationId'])assert.equal(schema[key].kind,'master');
 for(const key of ['partnerCourses','partnerOccupations']){assert.equal(schema[key].kind,'masterList');assert.equal(schema[key].required,false);}
});

test('both partner horoscope fields and qualification preferences are optional',()=>{
 const schema=Object.fromEntries(sections.flat().map(s=>[s.key,s]));
 for(const key of ['partnerRashi','partnerNakshatra','partnerQualifications','partnerCourses','partnerOccupations'])assert.equal(schema[key].required,false);
 assert.equal(schema.partnerRashi.group,'rashis');
 assert.equal(schema.partnerNakshatra.group,'nakshatras');
 assert.equal(schema.partnerGotra,undefined);
});
