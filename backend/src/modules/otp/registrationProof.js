import { AppError } from "../../utils/apiResponse.js";
import { normalizeEmail, normalizeMobile } from "../../utils/contact.js";
import { hashSessionToken } from "../../utils/otp.js";
import { findSession, consumeSession } from "./otp.repository.js";

// Batch 6 must call both helpers on the SAME checked-out client within one transaction.
// Never use a client-supplied "verified" flag or accept a verification for a changed contact.
export async function lockRegistrationProof(client, { token, email, mobile, nodeEnv }) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new AppError("A valid registration session is required.", 401, "INVALID_REGISTRATION_SESSION");
  }
  const s = await findSession(client, hashSessionToken(token), true);
  if (!s || s.email !== normalizeEmail(email) || s.mobile !== normalizeMobile(mobile) ||
      !s.email_verified_at || !s.mobile_verified_at ||
      !s.email_verification_mode || !s.mobile_verification_mode) {
    throw new AppError("Verify both current contact details before submitting.", 400, "CONTACT_VERIFICATION_REQUIRED");
  }
  if (nodeEnv !== "development" && nodeEnv !== "test" &&
      (s.email_verification_mode !== "SMTP" || s.mobile_verification_mode !== "SMS")) {
    throw new AppError("Real contact verification is required.", 400, "REAL_VERIFICATION_REQUIRED");
  }
  return {
    sessionId: s.session_id,
    email: s.email, mobile: s.mobile,
    emailVerifiedAt: s.email_verified_at, mobileVerifiedAt: s.mobile_verified_at,
    emailVerificationMode: s.email_verification_mode, mobileVerificationMode: s.mobile_verification_mode,
  };
}

export async function consumeRegistrationProof(client, sessionId) {
  if (!(await consumeSession(client, sessionId))) {
    throw new AppError("Verification session expired or was already used.", 409, "REGISTRATION_PROOF_UNAVAILABLE");
  }
}
