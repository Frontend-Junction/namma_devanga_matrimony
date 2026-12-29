import { Router } from "express";
import pool from "../../config/database.js";
import { authConfig } from "../../config/auth.config.js";
import { env } from "../../config/environment.js";
import { requireAuth, requireAdmin } from "../../middleware/auth.middleware.js";
import { assertTrustedMutation } from "../auth/auth.cookies.js";
import { AppError, sendSuccess } from "../../utils/apiResponse.js";
import { createAdminCreationService } from "./adminCreation.service.js";
import { assertLocalAdminBootstrap } from "./adminCreation.guard.js";

const router = Router();
const create = createAdminCreationService({
  pool, config:authConfig,
  bootstrapEnabled:process.env.ADMIN_BOOTSTRAP_ENABLED === "true",
  bootstrapCode:process.env.ADMIN_BOOTSTRAP_CODE || "",
});
function handler(bootstrap) {
  return async (req,res) => {
    // Preserve existing origin and custom-header policy.
    assertTrustedMutation(req,authConfig);
    if (bootstrap) assertLocalAdminBootstrap(req,authConfig,env.PORT);
    if (!req.is("application/json")) throw new AppError("Use application/json.",415,"UNSUPPORTED_MEDIA_TYPE");
    if (JSON.stringify(req.body ?? {}).length > 4096) throw new AppError("Request too large.",413,"PAYLOAD_TOO_LARGE");
    const data=await create({body:req.body,bootstrap,auth:req.auth,ip:req.ip||req.socket.remoteAddress||"unknown"});
    return sendSuccess(res,{status:201,message:"Administrator created successfully.",data});
  };
}
// First admin only. The one-time DB proof is supplied by backend config, never the browser.
router.post("/setup",handler(true));
// Additional admins only. The existing authenticated server session is authoritative.
router.post("/accounts",requireAuth,requireAdmin,handler(false));
export default router;
