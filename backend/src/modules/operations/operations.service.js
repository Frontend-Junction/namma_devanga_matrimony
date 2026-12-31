import {AppError} from "../../utils/apiResponse.js";
import {withTransaction} from "../../utils/transaction.js";
import * as defaultRepo from "./operations.repository.js";
const errors={
 NL001:[400,"INVALID_OPERATIONS_INPUT","Invalid operations input."],
 NL002:[403,"ADMIN_SESSION_REQUIRED","Current administrator session required."],
 NL003:[404,"OPERATIONS_NOT_FOUND","Requested record not found or unavailable."],
 NL004:[409,"OPERATIONS_CONFLICT","Record changed or is already pending. Refresh and retry."],
 NL005:[409,"MEMBERSHIP_NOT_ELIGIBLE","This membership is not eligible for the action."],
 NS001:[401,"INVALID_SESSION","Sign in again to continue."],
 "40P01":[409,"RETRY_OPERATION","Concurrent change. Please retry."],
 "40001":[409,"RETRY_OPERATION","Concurrent change. Please retry."],
 "23505":[409,"OPERATIONS_CONFLICT","Record already exists. Refresh and retry."],
 "57014":[503,"OPERATIONS_BUSY","Operations are busy. Please retry shortly."]
};
export function mapOperationsError(e){if(!Object.hasOwn(errors,e?.code))return e;const [status,code,message]=errors[e.code];return new AppError(message,status,code);}
export function createOperationsService({pool,environment,adminMfaRequired,repo=defaultRepo}){
 function actor(auth,role){
  if(auth?.role!==role||!auth.userId||!auth.sessionId)throw new AppError("Permission required.",403,"FORBIDDEN");
  return {userId:auth.userId,sessionId:auth.sessionId,environment,mfaRequired:adminMfaRequired};
 }
 async function adminRead(auth,work){actor(auth,"ADMIN");try{return await withTransaction(pool,async db=>{
   await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY");
   await db.query("SET LOCAL statement_timeout = '5s'");
   return work(db);
 });}catch(e){throw mapOperationsError(e);}}
 async function adminWrite(auth,work){
  const a=actor(auth,"ADMIN");
  try{return await withTransaction(pool,async db=>{await db.query("SET LOCAL statement_timeout = '5s'");return work(db,a);});}
  catch(e){throw mapOperationsError(e);}
 }
 return {
  dashboard:a=>adminRead(a,db=>repo.dashboard(db,environment)),
  refreshDashboard:a=>adminWrite(a,db=>repo.refreshDashboard(db,environment)),
  plans:a=>adminRead(a,db=>repo.plans(db)),
  updatePlan:(a,p)=>adminWrite(a,(db,who)=>repo.updatePlan(db,who,p)),
  subscriptions:(a,p)=>adminRead(a,db=>repo.subscriptions(db,p)),
  closures:(a,p)=>adminRead(a,db=>repo.listClosures(db,p)),
  review:(a,id,input)=>adminWrite(a,(db,who)=>repo.reviewClosure(db,who,id,input)),
  orders:(a,p)=>adminRead(a,db=>repo.orders(db,environment,p)),
  order:(a,id)=>adminRead(a,async db=>{
    const data=await repo.orderDetail(db,environment,id);
    if(!data)throw new AppError("Payment order not found.",404,"PAYMENT_NOT_FOUND");
    return data;
  }),
  audit:(a,p)=>adminRead(a,db=>repo.audit(db,p)),
  memberStatus:(a,id,p)=>adminWrite(a,(db,who)=>repo.setMemberStatus(db,who,id,p)),
  member:async auth=>{
    const a=actor(auth,"MEMBER");
    return withTransaction(pool,async db=>{
     await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY");
     await db.query("SET LOCAL statement_timeout = '5s'");
     const viewer=await repo.getViewer(db,a);
     if(!viewer)throw new AppError("Sign in again to continue.",401,"INVALID_SESSION");
     return repo.memberLifecycle(db,viewer);
    });
  },
  request:async(auth,p)=>{
    const a=actor(auth,"MEMBER");
    try{return await withTransaction(pool,async db=>{await db.query("SET LOCAL statement_timeout = '5s'");return repo.requestClosure(db,a,p);});}
    catch(e){throw mapOperationsError(e);}
  }
 };
}
