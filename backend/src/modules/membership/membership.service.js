import { AppError } from "../../utils/apiResponse.js";
import { withTransaction } from "../../utils/transaction.js";
import * as defaultRepo from "./membership.repository.js";

const errors={
  NS001:[401,"INVALID_SESSION","A current approved member session is required."],
  NS006:[400,"INVALID_MEMBER_INPUT","Invalid member input."],
  NM004:[403,"PAID_MEMBERSHIP_REQUIRED","Choose an active paid membership to view contacts."],
  NM005:[403,"CONTACT_LIMIT_REACHED","You have used all contact credits in your membership."],
  NM006:[404,"CONTACT_UNAVAILABLE","This member's contact details are not available."],
  "40001":[409,"RETRY_OPERATION","Concurrent update detected. Please retry."],
  "40P01":[409,"RETRY_OPERATION","Concurrent update detected. Please retry."]
};
function mapError(error){
  if(!Object.hasOwn(errors,error?.code))return error;
  const [status,code,message]=errors[error.code];return new AppError(message,status,code);
}
export function createMembershipService({pool,environment,repo=defaultRepo}){
  async function session(auth,work,read=true){
    if(auth?.role!=="MEMBER"||!auth.userId||!auth.sessionId)throw new AppError("Member permission required.",403,"FORBIDDEN");
    const actor={userId:auth.userId,sessionId:auth.sessionId,environment};
    try{
      return await withTransaction(pool,async db=>{
        if(!read)return work(db,actor);
        await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY");
        const viewer=await repo.getViewer(db,actor);
        if(!viewer)throw new AppError("A current approved member session is required.",401,"INVALID_SESSION");
        return work(db,viewer);
      });
    }catch(error){throw mapError(error);}
  }
  return {
    plans:auth=>session(auth,db=>repo.listPlans(db)),
    current:auth=>session(auth,async(db,v)=>{
      const result=await repo.currentMembership(db,v);
      if(!result)throw new AppError("Membership is temporarily unavailable.",503,"MEMBERSHIP_UNAVAILABLE");
      return result;
    }),
    history:(auth,page)=>session(auth,(db,v)=>repo.subscriptionHistory(db,v,page)),
    unlock:(auth,id)=>session(auth,(db,actor)=>repo.unlockContact(db,actor,id),false),
    sharing:(auth,enabled)=>{
      if(typeof enabled!=="boolean")throw new AppError("Supply a boolean enabled value.",400,"INVALID_MEMBER_INPUT");
      return session(auth,(db,actor)=>repo.setContactSharing(db,actor,enabled),false);
    }
  };
}
