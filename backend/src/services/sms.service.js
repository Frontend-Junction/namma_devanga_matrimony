import { env } from "../config/environment.js";
import pool from "../config/database.js";
import { AppError } from "../utils/apiResponse.js";
import { sendGetClickMediaOtp } from "./sms/getClickMedia.provider.js";
import { withDeliveryQuota } from "./deliveryQuota.service.js";

export function mobileDeliveryMode() {
  if (env.SMS_MODE === "console" && env.NODE_ENV !== "production") return "DEV";
  if (env.SMS_MODE === "getclickmedia" && env.GCM_ALLOW_PAID_SEND && env.GCM_CONTRACT_CONFIRMED) return "SMS";
  throw new AppError("Mobile OTP delivery is not configured.", 503, "SMS_UNAVAILABLE");
}

export async function sendMobileOtp(challenge) {
  if (mobileDeliveryMode() === "DEV") {
    console.info(`[LOCAL TEST ONLY — NO SMS SENT] Mobile OTP (${challenge.challengeId}): ${challenge.otp}`);
    return;
  }
  await withDeliveryQuota(pool, env, "sms", "SECURITY", () => sendGetClickMediaOtp(env, challenge));
}
