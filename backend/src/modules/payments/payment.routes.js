import {Router} from "express";
import pool from "../../config/database.js";
import {paymentConfig} from "../../config/payment.config.js";
import {authConfig} from "../../config/auth.config.js";
import {requireAuth,requireMember} from "../../middleware/auth.middleware.js";
import {assertTrustedMutation} from "../auth/auth.cookies.js";
import {incrementLimit} from "../otp/otp.repository.js";
import {hashRateLimitKey} from "../../utils/otp.js";
import {AppError,sendSuccess} from "../../utils/apiResponse.js";
import {parseCreate,parseOrderId} from "./payment.validation.js";
import {createPaymentService} from "./payment.service.js";
const router=Router(),service=createPaymentService({pool,config:paymentConfig});
router.use(requireAuth,requireMember);
async function limit(req,scope,max){
 if(!await incrementLimit(pool,scope,hashRateLimitKey(authConfig.rateSecret,scope,String(req.auth.userId)),60,max))
 throw new AppError("Too many payment requests.",429,"PAYMENT_RATE_LIMITED");
}
router.get("/options",async(req,res)=>{
 await limit(req,"payment-read",90);return sendSuccess(res,{data:await service.options(req.auth)});
});
router.post("/orders",async(req,res)=>{
 assertTrustedMutation(req,authConfig);
 if(!req.is("application/json"))throw new AppError("Use application/json.",415,"UNSUPPORTED_MEDIA_TYPE");
 await limit(req,"payment-create",8);
 const data=await service.create(req.auth,parseCreate(req.body,req.get("Idempotency-Key")));
 return sendSuccess(res,{status:data.status==="QUEUED"?202:200,message:"Payment order reserved.",data});
});
router.get("/orders",async(req,res)=>{
 await limit(req,"payment-read",90);
 if(Object.keys(req.query).some(k=>!["pageSize","cursor"].includes(k)))throw new AppError("Invalid query.",400,"INVALID_PAYMENT_INPUT");
 const size=req.query.pageSize??"20";
 if(typeof size!=="string"||!/^\d{1,2}$/.test(size)||Number(size)<1||Number(size)>50)throw new AppError("Invalid page size.",400,"INVALID_PAYMENT_INPUT");
 return sendSuccess(res,{data:await service.history(req.auth,Number(size),req.query.cursor?parseOrderId(req.query.cursor):null)});
});
router.get("/orders/:orderId",async(req,res)=>{
 await limit(req,"payment-read",90);return sendSuccess(res,{data:await service.get(req.auth,parseOrderId(req.params.orderId))});
});
export default router;
