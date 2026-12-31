// Optional disposable integration test: npm install --no-save --package-lock=false @electric-sql/pglite
// Every database operation uses in-memory PostgreSQL; never touches .env's DB.
import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const root=new URL('../',import.meta.url);
const db=new PGlite();
let server;
const ns='namma_devanga_matrimony';
const q=(s,a)=>db.query(s,a);
async function migration(path){
 const sql=await fs.readFile(new URL(path,root),'utf8');
 // Only adapt database name guards for the disposable embedded engine.
 await db.exec(sql.replaceAll("'namma_matrimony'","'postgres'").replaceAll('DATABASE namma_matrimony','DATABASE postgres'));
 console.log('Applied',path);
}
try{
 await db.exec('CREATE ROLE namma_devanga_owner; CREATE ROLE namma_shared_owner; CREATE ROLE namma_devanga_app;');
 await db.exec(`-- Open a NEW query tool connected to namma_matrimony as the administrator.
-- Intended for a new, dedicated database. Run once.
BEGIN;

DO $$
BEGIN
  IF current_database() <> 'postgres' THEN
    RAISE EXCEPTION 'Connect to namma_matrimony before running this script.';
  END IF;
END;
$$;

CREATE SCHEMA shared AUTHORIZATION namma_shared_owner;
CREATE SCHEMA namma_devanga_matrimony AUTHORIZATION namma_devanga_owner;

-- Restrict access in this database; future community roles need explicit grants.
REVOKE ALL PRIVILEGES ON DATABASE postgres FROM PUBLIC;
GRANT CONNECT ON DATABASE postgres TO namma_devanga_app;

REVOKE ALL PRIVILEGES ON SCHEMA public FROM PUBLIC;
REVOKE ALL PRIVILEGES ON SCHEMA shared FROM PUBLIC;
REVOKE ALL PRIVILEGES ON SCHEMA namma_devanga_matrimony FROM PUBLIC;

-- App may use schemas but cannot create objects in either.
GRANT USAGE ON SCHEMA shared TO namma_devanga_app;
GRANT USAGE ON SCHEMA namma_devanga_matrimony TO namma_devanga_app;

-- Shared lookup access is read-only for the runtime application.
GRANT SELECT ON ALL TABLES IN SCHEMA shared TO namma_devanga_app;

-- The migration owner can create foreign keys to shared master tables.
GRANT USAGE ON SCHEMA shared TO namma_devanga_owner;
GRANT SELECT, REFERENCES ON ALL TABLES IN SCHEMA shared
  TO namma_devanga_owner;

-- Apply these grants to future tables created by the shared owner.
ALTER DEFAULT PRIVILEGES FOR ROLE namma_shared_owner IN SCHEMA shared
  GRANT SELECT ON TABLES TO namma_devanga_app;

ALTER DEFAULT PRIVILEGES FOR ROLE namma_shared_owner IN SCHEMA shared
  GRANT SELECT, REFERENCES ON TABLES TO namma_devanga_owner;

-- New functions/procedures are not automatically executable by everyone.
ALTER DEFAULT PRIVILEGES FOR ROLE namma_shared_owner
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE namma_devanga_owner
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Application queries must use explicit schema-qualified table names.
ALTER ROLE namma_devanga_app IN DATABASE postgres
  SET search_path TO pg_catalog;

-- Tenant table and sequence permissions will be granted per table
-- in each upcoming migration, rather than granting blanket write access.

COMMIT;
`);
 await migration('database/migrations/shared/001_create_master_tables.sql');
 await migration('database/seeds/shared/001_seed_master_data.sql');
 const files=(await fs.readdir(new URL('database/migrations/devanga/',root))).sort();
 for(const f of files.filter(f=>Number(f.slice(0,3))<16)){
   await migration('database/migrations/devanga/'+f);
   if(f.startsWith('001'))await migration('database/seeds/devanga/001_seed_castes.sql');
 }
 // Create fictional members (one preexisting for migration backfill, two review cases).
 const {hashPassword}=await import(new URL('src/utils/password.js',root));
 const password='FictionalTestPassword-123!';
 const hash=await hashPassword(password);
 const id=async table=>(await q('SELECT id FROM '+table+' ORDER BY id LIMIT 1')).rows[0].id;
 const admin=(await q(`INSERT INTO ${ns}.users(email,password_hash,role) VALUES ('admin@example.test',$1,'ADMIN') RETURNING user_id::text`,[hash])).rows[0].user_id;
 async function register(n,complete=false,persist=true){
  await db.exec("BEGIN");
  const user=(await q(`INSERT INTO ${ns}.users(email,mobile,password_hash,email_verified_at,mobile_verified_at,email_verification_mode,mobile_verification_mode)
   VALUES($1,$2,$3,now(),now(),'DEV','DEV') RETURNING user_id::text`,[`member${n}@example.test`,`+91900000000${n}`,hash])).rows[0].user_id;
  const vals=await Promise.all(['shared.profile_created_by','shared.genders',ns+'.castes','shared.marital_statuses','shared.height_options','shared.physical_statuses','shared.languages','shared.states','shared.districts'].map(id));
  const requiredIds=complete?await Promise.all(['shared.rashis','shared.eating_habits','shared.smoking_habits','shared.drinking_habits'].map(id)):[null,null,null,null];
  const profile=(await q(`INSERT INTO ${ns}.member_profiles(user_id,profile_for_id,full_name,date_of_birth,place_of_birth,gender_id,caste_id,marital_status_id,height_id,physical_status_id,mother_tongue_id,native_state_id,native_district_id,current_city,about_me,rashi_id,eating_habits_id,smoking_habits_id,drinking_habits_id)
   VALUES($1,$2,$3,'1990-01-01','Test city',$4,$5,$6,$7,$8,$9,$10,$11,'Test city','A fictional test profile with no real personal details at all.',$12,$13,$14,$15) RETURNING matrimony_id,profile_id::text`,[user,vals[0],`Fictional Member ${n}`,...vals.slice(1),...requiredIds])).rows[0];
  await q(`INSERT INTO ${ns}.member_profile_photos(profile_id,position,is_primary,mime_type,image_data,width,height) VALUES($1,1,true,'image/png',decode('89504e470d0a1a0a','hex'),1,1)`,[profile.profile_id]);
  await db.exec(persist?"COMMIT":"ROLLBACK");return profile.matrimony_id;
 }
 const one=await register(1);
 await q(`SELECT ${ns}.refresh_operations_dashboard('test')`);
 const two=await register(2);
 await migration('database/migrations/devanga/'+files.find(f=>f.startsWith('016')));
 const three=await register(3);
 await db.exec(await fs.readFile(new URL('database/verification/016_verify_admin_dashboard.sql',root),'utf8'));
 await migration('database/migrations/devanga/'+files.find(f=>f.startsWith('017')));
 const [verified]=await db.exec(await fs.readFile(new URL('database/verification/017_verify_contact_and_required_biodata.sql',root),'utf8'));
 const flags=verified.rows[0];assert.equal(flags.contact_email_optional,true);assert.equal(flags.required_biodata_trigger_enabled,true);assert.equal(Number(flags.existing_profiles_missing_required_fields),3);
 console.log('PASS migration preserved all existing incomplete profiles');
 await assert.rejects(register(4),e=>e.code==='23514');await db.exec("ROLLBACK");
 console.log('PASS database rejects incomplete new biodata');
 await register(4,true,false);
 console.log('PASS database accepts complete new biodata (rolled back)');
 await assert.rejects(q(`UPDATE ${ns}.member_profiles SET rashi_id=NULL WHERE matrimony_id=$1`,[one]),e=>e.code==='23514');
 await db.exec("BEGIN");
 const requiredIds=await Promise.all(['shared.rashis','shared.eating_habits','shared.smoking_habits','shared.drinking_habits'].map(id));
 await q(`UPDATE ${ns}.member_profiles SET rashi_id=$1,eating_habits_id=$2,smoking_habits_id=$3,drinking_habits_id=$4 WHERE matrimony_id=$5`,[...requiredIds,one]);
 await db.exec("ROLLBACK");
 console.log('PASS database validates profile edit without altering legacy records');

 let totals=(await q(`SELECT * FROM ${ns}.admin_profile_totals`)).rows[0];
 assert.equal(Number(totals.total),3);assert.equal(Number(totals.pending),3);
 // Real application role, real API middleware, service, repositories and DB SQL.
 await db.exec('SET ROLE namma_devanga_app');
 // Reproduce the original parser bug using the same untyped bind parameters.
 await assert.rejects(q(`INSERT INTO ${ns}.email_notification_queue(recipient,event_type,event_id,interest_day) VALUES ($1,$2,$3,CASE WHEN $2='INTEREST_RECEIVED' THEN (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date ELSE NULL END) ON CONFLICT DO NOTHING RETURNING notification_id`,['fixture@example.test','PROFILE_APPROVED','original-parser-probe']),e=>e.code==='42P08');
 console.log('PASS reproduced original PostgreSQL 42P08');
 Object.assign(process.env,{NODE_ENV:'development',PORT:'5000',FRONTEND_URL:'http://localhost:5173',
 DB_HOST:'localhost',DB_NAME:'namma_matrimony',DB_SCHEMA:ns,DB_USER:'namma_devanga_app',DB_PASSWORD:'unused',
 OTP_HMAC_SECRET:randomBytes(32).toString('hex'),JWT_ACCESS_SECRET:randomBytes(32).toString('hex'),
 ADMIN_MFA_MODE:'password_only',ADMIN_BOOTSTRAP_ENABLED:'false',EMAIL_MODE:'console',SMS_MODE:'console',PAYMENT_MODE:'disabled'});
 const {default:pool}=await import(new URL('src/config/database.js',root));
 const wrapped=async(s,a)=>{const r=await q(s,a);return {...r,rowCount:r.affectedRows??r.rows.length,rows:r.rows.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,typeof v==='bigint'?String(v):v instanceof Uint8Array?Buffer.from(v):v])))};};
 pool.query=wrapped;pool.connect=async()=>({query:wrapped,release(){}});
 const {default:app}=await import(new URL('src/app.js',root));
 await new Promise(resolve=>{server=app.listen(0,'127.0.0.1',resolve);});
 const base="http://127.0.0.1:"+server.address().port+'/api/v1';
 async function call(path,{method='GET',body,token,expect=200,origin='http://localhost:5173'}={}){
  const r=await fetch(base+path,{method,headers:{'X-NDM-Client':'web',Origin:origin,...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const x=await r.json();
  assert.equal(r.status,expect,path+' '+JSON.stringify(x));console.log('PASS',method,path,r.status);return x.data;
 }
 const A=await call('/auth/admin/login',{method:'POST',body:{email:'admin@example.test',password}});
 const at=A.accessToken;const get=(path,opts={})=>call(path,{token:at,...opts});
 await call('/auth/login',{method:'POST',body:{email:'member1@example.test',password},expect:403});
 const first=await get('/admin/operations/dashboard');assert.equal(first.metrics.profiles.total,3);assert.equal(first.metrics.profiles.pending,3);
 const pending=await get('/admin/profiles?status=PENDING&page=1&pageSize=20');assert.equal(pending.total,3);assert.equal(pending.profiles.length,3);
 const detail=await get('/admin/profiles/'+one);assert.equal(detail.photos.length,1);const photo=await fetch(base+detail.photos[0].url.replace('/api/v1',''),{headers:{Authorization:'Bearer '+at}});assert.equal(photo.status,200);assert.equal(photo.headers.get('content-type'),'image/png');console.log('PASS protected admin photo');await get('/admin/profiles?status=ALL&matrimonyId='+two);
 await get('/admin/profiles/'+one+'/review',{method:'PATCH',body:{decision:'APPROVED',reason:null},origin:'https://other.example.test',expect:403});
 const review=await get('/admin/profiles/'+one+'/review',{method:'PATCH',body:{decision:'APPROVED',reason:null}});assert.equal(review.approvalStatus,'APPROVED');assert.equal(review.notificationQueued,true);
 await get('/admin/profiles/'+one+'/review',{method:'PATCH',body:{decision:'APPROVED',reason:null},expect:409});
 await get('/admin/profiles/'+two+'/review',{method:'PATCH',body:{decision:'REJECTED',reason:'Fictional test.'}});
 const after=await get('/admin/operations/dashboard');assert.deepEqual(after.metrics.profiles,{total:3,pending:1,approved:1,rejected:1});
 const m=await call('/auth/login',{method:'POST',body:{email:'member1@example.test',password}});assert.equal(m.user.role,'MEMBER');
 await call('/auth/login',{method:'POST',body:{email:'member2@example.test',password},expect:403});
 await call('/admin/profiles',{token:m.accessToken,expect:403});
 await call('/admin/operations/dashboard',{token:m.accessToken,expect:403});
 await call('/admin/enquiries',{token:m.accessToken,expect:403});
 await get('/admin/operations/dashboard/refresh',{method:'POST',body:{}});
 const plans=await get('/admin/operations/plans');assert.equal(plans.plans.length,4);
 const p=plans.plans.find(p=>p.planCode==='UNTIL_MARRIED');
 const payload={expectedVersion:p.catalogVersion,displayName:p.displayName,priceInr:'2999',validityType:p.validityType,durationMonths:p.durationMonths,contactLimit:p.contactLimit,relationshipManager:p.relationshipManager,description:p.description,badgeText:p.badgeText,isPublished:true,sortOrder:p.sortOrder};
 const updated=await get('/admin/operations/plans/UNTIL_MARRIED',{method:'PUT',body:payload});assert.equal(updated.pricePaise,299900);
 await get('/admin/operations/subscriptions?limit=25&status=ACTIVE');
 await get('/admin/operations/subscriptions?limit=25&status=EXPIRED');
 await get('/admin/operations/closure-requests?limit=25');
 await get('/admin/operations/orders?limit=25&status=PAID');
 await get('/admin/operations/orders/ndm_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',{expect:404});
 // Synthetic payment/term fixtures are restricted to this disposable database.
 await db.exec("RESET ROLE");
 const account=(await q(`INSERT INTO ${ns}.payment_gateway_accounts(account_code,display_name,provider_code,environment) VALUES('FIXTURE_TEST','Isolated fixture','CASHFREE','test') RETURNING payment_account_id::text`)).rows[0].payment_account_id;
 const profile=(await q(`SELECT profile_id::text,user_id::text FROM ${ns}.member_profiles WHERE matrimony_id=$1`,[one])).rows[0];
 const plan=(await q(`SELECT plan_id::text FROM ${ns}.membership_plans WHERE plan_code='UNTIL_MARRIED'`)).rows[0].plan_id;
 const sub=(await q(`INSERT INTO ${ns}.member_subscriptions(profile_id,plan_id,plan_code_snapshot,plan_name_snapshot,price_paise_snapshot,validity_type_snapshot,contact_limit_snapshot,relationship_manager_snapshot,description_snapshot,activation_reference,starts_at) VALUES($1,$2,'UNTIL_MARRIED','Fixture plan',299900,'UNTIL_MARRIED',350,true,'{}','fixture-only',now()-interval '1 day') RETURNING subscription_id::text`,[profile.profile_id,plan])).rows[0].subscription_id;
 const oid='ndm_'+ 'b'.repeat(32);
 await q(`INSERT INTO ${ns}.payment_orders(order_id,request_key,profile_id,user_id,payment_account_id,environment,merchant_fingerprint,plan_id,plan_code,plan_name,amount_paise,validity_type,contact_limit,relationship_manager,description,customer_phone,methods,return_url,status,subscription_id,expires_at) VALUES($1,gen_random_uuid(),$2,$3,$4,'test',repeat('a',64),$5,'UNTIL_MARRIED','Fixture plan',299900,'UNTIL_MARRIED',350,true,'{}','+919000000001','upi,cc,dc','https://example.test','PAID',$6,now()+interval '1 day')`,[oid,profile.profile_id,profile.user_id,account,plan,sub]);
 await q(`INSERT INTO ${ns}.payment_transactions(order_id,payment_account_id,provider_payment_id,amount_paise,currency,status,captured,method) VALUES($1,$2,'fixture_tx',299900,'INR','SUCCESS',true,'upi')`,[oid,account]);
 await q(`INSERT INTO ${ns}.payment_settlements(order_id,provider_payment_id,settlement_id,status,gross_paise,fee_paise,net_paise) VALUES($1,'fixture_tx','fixture_settlement','SUCCESS',299900,0,299900)`,[oid]);
 await db.exec("SET ROLE namma_devanga_app");
 const subscriptions=await get('/admin/operations/subscriptions?status=ACTIVE&matrimonyId='+one);assert.equal(subscriptions.items[0].amountPaise,299900);
 const orders=await get('/admin/operations/orders?status=PAID&matrimonyId='+one);assert.equal(orders.items[0].orderId,oid);
 const financial=await get('/admin/operations/orders/'+oid);assert.equal(financial.transactions[0].status,'SUCCESS');assert.equal(financial.settlements[0].netPaise,299900);assert(!Object.hasOwn(financial,'paymentSessionId'));
 const close=await call('/members/membership/lifecycle/closure-requests',{token:m.accessToken,method:'POST',body:{reason:'MARRIED',confirmClosure:true},expect:202});
 const closures=await get('/admin/operations/closure-requests?status=PENDING');assert.equal(closures.items[0].requestId,close.requestId);
 const closure=await get('/admin/operations/closure-requests/'+close.requestId,{method:'PATCH',body:{decision:'APPROVED',note:'Fictional test closure'}});assert.equal(closure.automaticRefund,false);assert.equal(closure.status,'APPROVED');
 const cancelled=await get('/admin/operations/subscriptions?status=CANCELLED');assert.equal(cancelled.items[0].subscriptionId,sub);
 await get('/admin/operations/members/'+one+'/status',{method:'PATCH',body:{expectedStatus:'ACTIVE',status:'SUSPENDED',reason:'Fictional test'}});
 await call('/auth/me',{token:m.accessToken,expect:401});
 await get('/admin/operations/members/'+one+'/status',{method:'PATCH',body:{expectedStatus:'SUSPENDED',status:'ACTIVE',reason:'Fictional restore'}});
 await get('/admin/accounts',{method:'POST',body:{email:'member1@example.test',password,confirmPassword:password},expect:409});
 await get('/admin/accounts',{method:'POST',body:{email:'second-admin@example.test',password,confirmPassword:password},expect:201});
 const contactInput={fullName:'Fictional Tester',mobile:'9000000009',enquiryType:'registration',message:'Fictional contact enquiry for regression test.',consent:true};
 const contact=await call('/contact',{method:'POST',body:{...contactInput,email:'contact@example.test'},expect:201});
 const blankEmail=await call('/contact',{method:'POST',body:{...contactInput,email:''},expect:201});
 const missingEmail=await call('/contact',{method:'POST',body:contactInput,expect:201});
 await call('/contact',{method:'POST',body:{...contactInput,email:'invalid'},expect:400});
 await call('/contact',{method:'POST',body:{...contactInput,mobile:'+919000000009',email:null},expect:429});
 const enquiries=await get('/admin/enquiries?limit=25&status=NEW');
 const byId=id=>enquiries.items.find(x=>x.enquiryId===id);
 assert.equal(byId(contact.enquiryId).email,'contact@example.test');
 assert.equal(byId(blankEmail.enquiryId).email,null);assert.equal(byId(missingEmail.enquiryId).email,null);
 await get('/admin/enquiries/'+blankEmail.enquiryId+'/resolve',{method:'PATCH',body:{}});
 const resolved=await get('/admin/enquiries?limit=25&status=RESOLVED');assert.equal(resolved.items.find(x=>x.enquiryId===blankEmail.enquiryId).email,null);
 console.log('PASS enquiries without email remain visible and resolvable by admin');
 const audit=await get('/admin/operations/audit?limit=25');for(const action of ['PROFILE_REVIEW','ADMIN_CREATED','ENQUIRY_RESOLVED','PLAN_UPDATE','MEMBER_STATUS','CLOSURE_REVIEW'])assert(audit.items.some(a=>a.action===action),action);
 const queue=await q(`SELECT event_type,event_id,interest_day FROM ${ns}.email_notification_queue WHERE event_type IN ('PROFILE_APPROVED','PROFILE_REJECTED')`);
 assert.equal(queue.rows.length,2);assert(queue.rows.every(x=>x.interest_day===null));
 await get('/auth/logout',{method:'POST'});
 await get('/admin/profiles',{expect:401});
 console.log('ALL EMBEDDED POSTGRESQL ADMIN API CHECKS PASSED');
}catch(e){console.error('TEST FAILURE',e.message,e.code,e.detail,e.where);process.exitCode=1;}
finally{if(server)await new Promise(r=>server.close(r));await db.close();}
