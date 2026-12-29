import { AppError } from "../../utils/apiResponse.js";
import { withTransaction } from "../../utils/transaction.js";
import { sendProfileApprovedEmail,sendProfileRejectedEmail } from "../../services/notification.service.js";
import * as defaultRepo from "./admin.repository.js";

const errors={
  ND001:["Invalid review decision.",400,"INVALID_ADMIN_INPUT"],
  ND002:["A current administrator session is required.",403,"FORBIDDEN"],
  ND003:["Profile not found.",404,"PROFILE_NOT_FOUND"],
  ND004:["This profile has already been reviewed.",409,"PROFILE_ALREADY_REVIEWED"],
  ND005:["The member account or verification is not eligible for review.",409,"PROFILE_NOT_ELIGIBLE"],
};
export async function reviewProfile({pool,auth,environment,matrimonyId,decision,reason,adminMfaRequired=true,
    repo=defaultRepo,approved=sendProfileApprovedEmail,rejected=sendProfileRejectedEmail}){
  if(auth?.role!=="ADMIN")throw new AppError("Administrator permission required.",403,"FORBIDDEN");
  try{
    return await withTransaction(pool,async client=>{
      const row=await repo.decideProfile(client,{
        adminId:auth.userId,sessionId:auth.sessionId,environment,matrimonyId,decision,reason,adminMfaRequired,
      });
      // Audit event + review + queue insert commit together. No synchronous provider call.
      const notify=decision==="APPROVED"?approved:rejected;
      const notification=await notify(client,row.recipient,"profile-review:"+String(row.review_id));
      return {matrimonyId:row.matrimony_id,approvalStatus:row.approval_status,
        reviewedAt:row.reviewed_at,reviewId:String(row.review_id),notificationQueued:notification.queued};
    });
  }catch(error){
    if(Object.hasOwn(errors,error?.code))throw new AppError(...errors[error.code]);
    throw error;
  }
}
