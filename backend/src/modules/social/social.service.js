import { AppError } from "../../utils/apiResponse.js";
import { withTransaction } from "../../utils/transaction.js";
import { sendInterestReceivedEmail,sendInterestAcceptedEmail } from "../../services/notification.service.js";
import * as defaultRepo from "./social.repository.js";

const errorMap={
 NS001:[401,"INVALID_SESSION","A current approved member session is required."],
 NS002:[404,"PROFILE_NOT_FOUND","Profile is unavailable."],
 NS003:[400,"SELF_INTERACTION","You cannot favorite or send an interest to yourself."],
 NS004:[409,"INTEREST_CONFLICT","An interest already exists or has been resolved. Refresh the list."],
 NS005:[404,"INTEREST_NOT_FOUND","Interest not found."],
 NS006:[400,"INVALID_SOCIAL_INPUT","Invalid input."],
 NS007:[403,"INTEREST_ACTION_FORBIDDEN","You are not permitted to perform that interest action."],
 "23505":[409,"INTEREST_CONFLICT","A concurrent interest already exists. Refresh the list."],
 "40001":[409,"RETRY_OPERATION","Concurrent change detected. Try again."],
 "40P01":[409,"RETRY_OPERATION","Concurrent change detected. Try again."],
};
function mapError(error){
 if(!Object.hasOwn(errorMap,error?.code))return error;
 const [status,code,message]=errorMap[error.code];return new AppError(message,status,code);
}
function interestResponse(row,notificationQueued){
 return {interestId:String(row.interest_id),status:row.status,createdAt:row.created_at,updatedAt:row.updated_at,
   changed:row.changed===true,notificationQueued};
}
export function createSocialService({pool,environment,repo=defaultRepo,
 notifyReceived=sendInterestReceivedEmail,notifyAccepted=sendInterestAcceptedEmail}){
 async function transaction(auth,work,read=false){
   if(auth?.role!=="MEMBER"||!auth.userId||!auth.sessionId)throw new AppError("Member permission required.",403,"FORBIDDEN");
   const actor={userId:auth.userId,sessionId:auth.sessionId,environment};
   try{
     return await withTransaction(pool,async db=>{
       let viewer=null;
       if(read){
         await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
         viewer=await repo.getViewer(db,actor);
         if(!viewer)throw new AppError("A current approved member session is required.",401,"INVALID_SESSION");
       }
       // Write functions independently check the live session under DB locks.
       return work(db,actor,viewer);
     });
   }catch(error){throw mapError(error);}
 }
 return {
   matches:(auth,page)=>transaction(auth,(db,a,v)=>repo.listMatches(db,v,environment,page),true),
   favorites:(auth,page)=>transaction(auth,(db,a,v)=>repo.listFavorites(db,v,environment,page),true),
   interests:(auth,input)=>transaction(auth,(db,a,v)=>repo.listInterests(db,v,environment,input),true),
   relationships:(auth,ids)=>transaction(auth,(db,a,v)=>repo.relationships(db,v,environment,ids),true),
   favorite:(auth,id,add)=>transaction(auth,async(db,actor)=>{
     const row=await repo.setFavorite(db,actor,id,add);
     return {matrimonyId:id,isFavorite:row.is_favorite,changed:row.changed};
   }),
   send:(auth,id)=>transaction(auth,async(db,actor)=>{
     const row=await repo.sendInterest(db,actor,id);
     let queued=false;
     if(row.changed===true){
       // One stable event per new attempt (including resend). The queue insert commits together
       // with the interest, not with a synchronous external provider call.
       queued=(await notifyReceived(db,row.notification_recipient,"interest:"+String(row.interest_id)+":received")).queued;
     }
     return interestResponse(row,queued);
   }),
   respond:(auth,id,action)=>transaction(auth,async(db,actor)=>{
     const row=await repo.respondInterest(db,actor,id,action);
     let queued=false;
     if(row.changed===true&&row.status==="ACCEPTED"){
       queued=(await notifyAccepted(db,row.notification_recipient,"interest:"+String(row.interest_id)+":accepted")).queued;
     }
     return interestResponse(row,queued);
   })
 };
}
