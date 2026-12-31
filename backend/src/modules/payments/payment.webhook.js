import express from "express";
import {createHash} from "node:crypto";
import pool from "../../config/database.js";
import {paymentConfig as config} from "../../config/payment.config.js";
import {AppError} from "../../utils/apiResponse.js";
import {withTransaction} from "../../utils/transaction.js";
import {schema as ns,ORDER_ID} from "./payment.constants.js";
import {accountByCode} from "./payment.repository.js";
import {parseAccountCode,readCashfreeCredentials} from "./payment.validation.js";
import {verifyWebhook} from "./providers/cashfree.provider.js";
const router=express.Router();
router.post("/:accountCode",express.raw({type:"application/json",limit:"256kb",inflate:false}),async(req,res)=>{
 if(config.mode==="disabled")throw new AppError("Payment webhooks unavailable.",503,"PAYMENTS_UNAVAILABLE");
 const code=parseAccountCode(req.params.accountCode);
 const account=await accountByCode(pool,code,config.mode);
 // Raw bytes only, signature validated before parsing; do not log bodies.
 if(!account||!Buffer.isBuffer(req.body))throw new AppError("Invalid webhook.",400,"INVALID_WEBHOOK");
 const credentials=readCashfreeCredentials(account);
 if(!verifyWebhook(req.body,req.get("x-webhook-timestamp"),req.get("x-webhook-signature"),credentials.clientSecret))
 throw new AppError("Invalid webhook signature.",401,"INVALID_WEBHOOK");
 let body;try{body=JSON.parse(req.body.toString("utf8"));}catch{throw new AppError("Invalid webhook.",400,"INVALID_WEBHOOK");}
 const id=body?.data?.order?.order_id??body?.data?.refund?.order_id;
 const type=body?.type;
 if(typeof type!=="string"||!/^[A-Z0-9_]{1,80}$/.test(type))throw new AppError("Invalid webhook.",400,"INVALID_WEBHOOK");
 // Account may be shared with another community. Never expose its records.
 if(typeof id!=="string"||!ORDER_ID.test(id))return res.sendStatus(200);
 const digest=createHash("sha256").update(req.body).digest("hex");
 await withTransaction(pool,async db=>{
  const {rows:[order]}=await db.query(`SELECT order_id FROM ${ns}.payment_orders WHERE order_id=$1 AND payment_account_id=$2 AND environment=$3`,
  [id,account.payment_account_id,config.mode]);
  if(!order)return;
  const result=await db.query(`INSERT INTO ${ns}.payment_webhook_events(payment_account_id,event_digest,order_id,event_type)
  VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`,[account.payment_account_id,digest,id,type]);
  if(result.rowCount){
   // Wake reconciliation. Never grant a subscription from the webhook JSON.
   await db.query(`UPDATE ${ns}.payment_orders SET next_check_at=LEAST(next_check_at,clock_timestamp()) WHERE order_id=$1 AND status<>'REFUNDED'`,[id]);
   await db.query(`UPDATE ${ns}.payment_refunds SET next_check_at=LEAST(next_check_at,clock_timestamp()) WHERE order_id=$1 AND status IN ('REQUESTED','PENDING')`,[id]);
  }
 });
 return res.sendStatus(200);
});
export default router;
