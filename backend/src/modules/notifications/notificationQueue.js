// Durable claim/finalization helpers. No SMTP calls while a DB transaction is open.
import { randomUUID } from "node:crypto";
import { withTransaction } from "../../utils/transaction.js";
const ns="namma_devanga_matrimony";
const queue=ns+".email_notification_queue",runs=ns+".email_interest_digest_runs";
export async function claimImmediate(db){
 const {rows:[row]}=await db.query(`WITH next AS (
  SELECT notification_id FROM ${queue}
  WHERE status='PENDING' AND event_type<>'INTEREST_RECEIVED' AND available_at<=clock_timestamp()
  ORDER BY CASE WHEN event_type='PASSWORD_RESET' THEN 0
   WHEN event_type IN ('PROFILE_APPROVED','PROFILE_REJECTED','PAYMENT_SUCCESS','PAYMENT_FAILED','REFUND_SUCCESS') THEN 1
   WHEN event_type LIKE 'PLAN_%' THEN 2 ELSE 3 END,notification_id
  LIMIT 1 FOR UPDATE SKIP LOCKED)
  UPDATE ${queue} q SET status='SENDING',claimed_at=clock_timestamp() FROM next
  WHERE q.notification_id=next.notification_id RETURNING q.notification_id,q.recipient,q.event_type,q.event_id`);
 return row??null;
}
export async function claimDigest(pool,sendHour,{idFactory=randomUUID}={}){
 return withTransaction(pool,async db=>{
  // The previous IST calendar day closes before delivery. Backlog is combined
  // with all other mature pending events, at most one run per recipient/day.
  const {rows:[candidate]}=await db.query(`WITH clock AS (
   SELECT (statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date AS today,
   extract(hour FROM statement_timestamp() AT TIME ZONE 'Asia/Kolkata') AS hour)
   SELECT q.recipient,c.today::text AS today FROM ${queue} q CROSS JOIN clock c
   WHERE q.status='PENDING' AND q.event_type='INTEREST_RECEIVED' AND q.available_at<=clock_timestamp()
    AND q.interest_day<c.today AND c.hour >= $1
    AND NOT EXISTS(SELECT 1 FROM ${runs} d WHERE d.recipient=q.recipient AND d.send_day=c.today)
   ORDER BY q.interest_day,q.notification_id LIMIT 1`,[sendHour]);
  if(!candidate)return null;
  const id=idFactory();
  const {rowCount}=await db.query(`INSERT INTO ${runs}(digest_id,recipient,send_day) VALUES($1,$2,$3::date)
    ON CONFLICT(recipient,send_day) DO NOTHING`,[id,candidate.recipient,candidate.today]);
  if(!rowCount)return null;
  const claimed=await db.query(`UPDATE ${queue} SET status='SENDING',claimed_at=clock_timestamp(),digest_id=$1
   WHERE status='PENDING' AND event_type='INTEREST_RECEIVED' AND recipient=$2 AND interest_day<$3::date
   AND available_at<=clock_timestamp()`,[id,candidate.recipient,candidate.today]);
  if(!claimed.rowCount){await db.query(`DELETE FROM ${runs} WHERE digest_id=$1`,[id]);return null;}
  return {digest_id:id,event_type:"INTEREST_RECEIVED",recipient:candidate.recipient};
 });
}
const endings=new Set(["SENT","SIMULATED","SKIPPED","FAILED"]);
export async function finishClaim(pool,row,outcome){
 if(outcome!=="DEFER"&&!endings.has(outcome))throw Error("Invalid queue outcome");
 if(row.digest_id){
  return withTransaction(pool,async db=>{
   if(outcome==="DEFER"){
    // Safe only when quota reservation failed BEFORE SMTP. Release the day slot.
    await db.query(`UPDATE ${queue} SET status='PENDING',available_at=clock_timestamp()+interval '1 hour',claimed_at=NULL,digest_id=NULL
     WHERE digest_id=$1 AND status='SENDING'`,[row.digest_id]);
    await db.query(`DELETE FROM ${runs} WHERE digest_id=$1`,[row.digest_id]);
   }else{
    await db.query(`UPDATE ${queue} SET status=$2,completed_at=clock_timestamp() WHERE digest_id=$1 AND status='SENDING'`,[row.digest_id,outcome]);
   }
  });
 }
 if(outcome==="DEFER"){
  return pool.query(`UPDATE ${queue} SET status='PENDING',available_at=clock_timestamp()+($2::integer*interval '1 minute'),claimed_at=NULL
    WHERE notification_id=$1 AND status='SENDING'`,[row.notification_id,row.event_type==="PASSWORD_RESET"?1:60]);
 }
 return pool.query(`UPDATE ${queue} SET status=$2,completed_at=clock_timestamp() WHERE notification_id=$1 AND status='SENDING'`,[row.notification_id,outcome]);
}
