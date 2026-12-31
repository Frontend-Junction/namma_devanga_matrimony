import {Router} from "express";
import pool from "../../config/database.js";
import {authConfig} from "../../config/auth.config.js";
import {requireAuth,requireAdmin,requireMember} from "../../middleware/auth.middleware.js";
import {assertTrustedMutation} from "../auth/auth.cookies.js";
import {hashRateLimitKey} from "../../utils/otp.js";
import {incrementLimit} from "../otp/otp.repository.js";
import {AppError,sendSuccess} from "../../utils/apiResponse.js";
import {createOperationsService} from "./operations.service.js";
import * as v from "./operations.validation.js";
const service=createOperationsService({pool,environment:authConfig.environment,adminMfaRequired:authConfig.adminMfaMode==="totp"});
async function limit(req,scope,max){
 if(!await incrementLimit(pool,scope,hashRateLimitKey(authConfig.rateSecret,scope,String(req.auth.userId)),60,max))
  throw new AppError("Too many requests. Try again later.",429,"OPERATIONS_RATE_LIMITED");
}
function mutation(req){
 assertTrustedMutation(req,authConfig);v.noQuery(req.query);
 if(!req.is("application/json"))throw new AppError("Use application/json.",415,"UNSUPPORTED_MEDIA_TYPE");
}
const adminRouter=Router();
adminRouter.use(requireAuth,requireAdmin);
adminRouter.use(async(req,res,next)=>{await limit(req,["GET","HEAD"].includes(req.method)?"admin-operations-read":"admin-operations-write",["GET","HEAD"].includes(req.method)?60:15);next();});
adminRouter.get("/dashboard",async(req,res)=>{v.noQuery(req.query);return sendSuccess(res,{data:await service.dashboard(req.auth)});});
adminRouter.post("/dashboard/refresh",async(req,res)=>{
 mutation(req);
 if(!req.body||typeof req.body!=="object"||Array.isArray(req.body)||Object.keys(req.body).length)
  throw new AppError("Invalid dashboard refresh request.",400,"INVALID_OPERATIONS_INPUT");
 await limit(req,"admin-dashboard-refresh",3);
 return sendSuccess(res,{data:await service.refreshDashboard(req.auth)});
});
adminRouter.get("/plans",async(req,res)=>{v.noQuery(req.query);return sendSuccess(res,{data:{plans:await service.plans(req.auth)}});});
adminRouter.put("/plans/:planCode",async(req,res)=>{mutation(req);return sendSuccess(res,{message:"Plan updated for future purchases.",data:await service.updatePlan(req.auth,v.parsePlan(req.params.planCode,req.body))});});
adminRouter.get("/subscriptions",async(req,res)=>sendSuccess(res,{data:await service.subscriptions(req.auth,v.parseSubscriptions(req.query))}));
adminRouter.get("/closure-requests",async(req,res)=>sendSuccess(res,{data:await service.closures(req.auth,v.parseClosures(req.query))}));
adminRouter.patch("/closure-requests/:requestId",async(req,res)=>{mutation(req);return sendSuccess(res,{message:"Closure request reviewed.",data:await service.review(req.auth,v.id(req.params.requestId),v.parseClosureReview(req.body))});});
adminRouter.get("/orders",async(req,res)=>sendSuccess(res,{data:await service.orders(req.auth,v.parseOrders(req.query))}));
adminRouter.get("/orders/:orderId",async(req,res)=>{v.noQuery(req.query);return sendSuccess(res,{data:await service.order(req.auth,v.orderId(req.params.orderId))});});
adminRouter.patch("/members/:matrimonyId/status",async(req,res)=>{mutation(req);return sendSuccess(res,{message:"Member account status updated.",data:await service.memberStatus(req.auth,v.matrimonyId(req.params.matrimonyId),v.parseMemberStatus(req.body))});});
adminRouter.get("/audit",async(req,res)=>sendSuccess(res,{data:await service.audit(req.auth,v.parseAudit(req.query))}));

const memberRouter=Router();
memberRouter.use(requireAuth,requireMember);
memberRouter.get("/",async(req,res)=>{v.noQuery(req.query);await limit(req,"member-lifecycle-read",60);return sendSuccess(res,{data:await service.member(req.auth)});});
memberRouter.post("/closure-requests",async(req,res)=>{mutation(req);await limit(req,"member-closure-request",5);
 return sendSuccess(res,{status:202,message:"Membership closure request submitted for review.",data:await service.request(req.auth,v.parseClosure(req.body))});});
export {adminRouter,memberRouter};
