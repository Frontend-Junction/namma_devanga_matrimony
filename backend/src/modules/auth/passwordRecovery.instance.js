import pool from "../../config/database.js";
import { env } from "../../config/environment.js";
import { createRecoveryService } from "./passwordRecovery.service.js";
export const recoveryService=createRecoveryService({
 pool,environment:env.NODE_ENV,rateSecret:env.OTP_HMAC_SECRET,enabled:()=>env.EMAIL_MODE!=="disabled",
});
