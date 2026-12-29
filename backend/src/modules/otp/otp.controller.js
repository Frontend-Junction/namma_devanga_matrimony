import pool from "../../config/database.js";
import { env } from "../../config/environment.js";
import { AppError, sendSuccess } from "../../utils/apiResponse.js";
import { createOtpService } from "./otp.service.js";
import { getDeliveryMode, deliverOtp } from "../../services/otpDelivery.service.js";
import { sendOtpSchema, verifyOtpSchema } from "./otp.validation.js";

const service = createOtpService({
  pool,
  secret: env.OTP_HMAC_SECRET,
  nodeEnv: env.NODE_ENV,
  dailyEmailLimit: env.EMAIL_OTP_DAILY_LIMIT,
  dailySmsLimit: env.SMS_DAILY_LIMIT,
  delivery: { getMode: getDeliveryMode, send: deliverOtp },
});

function token(req) {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get("Authorization") ?? "");
  if (!match) throw new AppError("A registration session token is required.", 401, "REGISTRATION_TOKEN_REQUIRED");
  return match[1];
}

const ip = (req) => req.ip || req.socket.remoteAddress || "unknown";

export async function createSession(req, res) {
  return sendSuccess(res, {
    status: 201, message: "Verification session created.",
    data: await service.startSession(ip(req)),
  });
}

export async function getSessionStatus(req, res) {
  return sendSuccess(res, {
    message: "Verification status retrieved.",
    data: await service.getStatus(token(req), ip(req)),
  });
}

export async function sendOtp(req, res) {
  const input = sendOtpSchema.parse(req.body);
  const data = await service.send({ ...input, token: token(req), ip: ip(req) });

  const message = data.alreadyVerified
    ? "This contact is already verified in your session."
    : data.simulated
      ? "Local test code generated. No real message was sent."
      : "Verification code accepted for delivery.";

  return sendSuccess(res, { message, data });
}

export async function verifyOtp(req, res) {
  const input = verifyOtpSchema.parse(req.body);
  const data = await service.verify({ ...input, token: token(req), ip: ip(req) });

  return sendSuccess(res, {
    message: data.realContactVerified ? "Contact verified successfully." : "Local test verification completed.",
    data,
  });
}
