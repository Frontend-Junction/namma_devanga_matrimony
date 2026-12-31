const events=new Set(["PLAN_EXPIRING_7D","PLAN_EXPIRING_1D","PLAN_EXPIRED"]);
export async function isCurrentMembershipNotice(db,row,environment){
 // Existing Batch 5 notifications and receipts remain unchanged.
 if(!events.has(row.event_type)||!row.event_id.startsWith("membership:"))return true;
 const id=/^membership:([1-9][0-9]{0,18})$/.exec(row.event_id)?.[1];
 if(!id||BigInt(id)>9223372036854775807n)return false;
 const {rows:[r]}=await db.query(`SELECT namma_devanga_matrimony.membership_notice_eligible($1,$2,$3,$4,clock_timestamp()) AS eligible`,
 [id,row.event_type,row.recipient,environment]);
 return r?.eligible===true;
}
