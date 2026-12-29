import { emailDeliveryMode, sendEmailOtp } from "./email.service.js";
import { mobileDeliveryMode, sendMobileOtp } from "./sms.service.js";

export function getDeliveryMode(channel) {
  return channel === "email" ? emailDeliveryMode() : mobileDeliveryMode();
}

export async function deliverOtp(challenge) {
  // A mode change must not turn a test verification into a real verification.
  if (getDeliveryMode(challenge.channel) !== challenge.deliveryMode) {
    throw new Error("OTP delivery configuration changed.");
  }

  if (challenge.channel === "email") await sendEmailOtp(challenge);
  else await sendMobileOtp(challenge);
}
