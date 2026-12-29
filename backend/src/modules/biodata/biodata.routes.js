import { Router } from "express";
import multer from "multer";
import pool from "../../config/database.js";
import { env } from "../../config/environment.js";
import { AppError, sendSuccess } from "../../utils/apiResponse.js";
import { hashSessionToken, hashRateLimitKey } from "../../utils/otp.js";
import { findSession, incrementLimit } from "../otp/otp.repository.js";
import { MAX_PHOTO_BYTES, validateBiodata } from "./biodata.validation.js";
import { normalizePhotos } from "./biodata.photos.js";
import { registerBiodata } from "./biodata.service.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 3, fileSize: MAX_PHOTO_BYTES + 1, fields: 1,
    fieldSize: 64 * 1024, fieldNameSize: 32, fieldNestingDepth: 0, fieldArrayIndexLimit: 0, parts: 5, headerPairs: 50 },
}).array("photos", 3);

// Bound memory/CPU per server process, not just per request.
let active = 0;
const maxConcurrent = 2;
const limit = async (scope, subject, max) => {
  if (!await incrementLimit(pool, scope, hashRateLimitKey(env.OTP_HMAC_SECRET, scope, subject), 3600, max)) {
    throw new AppError("Too many registration attempts. Try again later.", 429, "RATE_LIMITED");
  }
};

function parseUpload(req, res) {
  return new Promise((resolve, reject) => {
    upload(req, res, error => {
      if (!error) return resolve();
      if (error instanceof multer.MulterError) {
        const tooLarge = ["LIMIT_FILE_SIZE", "LIMIT_FIELD_VALUE"].includes(error.code);
        return reject(new AppError("Upload one JSON biodata field and one to three photos, each up to 5 MB.",
          tooLarge ? 413 : 400, "INVALID_UPLOAD"));
      }
      reject(new AppError("Invalid multipart upload.", 400, "INVALID_UPLOAD"));
    });
  });
}

router.post("/register", async (req, res) => {
  if (!req.is("multipart/form-data")) throw new AppError("Use multipart/form-data.", 415, "UNSUPPORTED_MEDIA_TYPE");
  const length = req.get("Content-Length");
  if (length && Number(length) > 16 * 1024 * 1024) {
    throw new AppError("Registration payload is too large.", 413, "PAYLOAD_TOO_LARGE");
  }
  const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get("Authorization") ?? "")?.[1];
  if (!token) throw new AppError("A registration session token is required.", 401, "REGISTRATION_TOKEN_REQUIRED");
  if (active >= maxConcurrent) throw new AppError("Registration is busy. Please retry.", 503, "REGISTRATION_BUSY");
  active++;
  try {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    await limit("biodata-register-ip", ip, 15);
    const session = await findSession(pool, hashSessionToken(token));
    if (!session) throw new AppError("Verification session expired or invalid.", 401, "INVALID_REGISTRATION_SESSION");
    if (!session.email_verified_at || !session.mobile_verified_at ||
        (env.NODE_ENV === "production" && (session.email_verification_mode !== "SMTP" || session.mobile_verification_mode !== "SMS"))) {
      throw new AppError("Verify both email and mobile before submitting.", 400, "CONTACT_VERIFICATION_REQUIRED");
    }
    await limit("biodata-register-session", session.session_id, 8);
    await parseUpload(req, res);
    if (req.aborted || res.destroyed) return;
    if (Object.keys(req.body ?? {}).length !== 1 || typeof req.body.biodata !== "string") throw new AppError("Supply only the biodata JSON field.", 400, "INVALID_UPLOAD");
    const input = validateBiodata(req.body.biodata, req.files?.length ?? 0);
    if (input.email !== session.email || input.mobile !== session.mobile) {
      throw new AppError("Contacts changed. Verify the current email and mobile.", 400, "CONTACT_VERIFICATION_REQUIRED");
    }
    const photos = await normalizePhotos(req.files);
    if (req.aborted || res.destroyed) return;
    const data = await registerBiodata({ pool, input, photos, token, nodeEnv: env.NODE_ENV });
    return sendSuccess(res, { status: 201, message: "Biodata submitted successfully. Your profile is pending administrator review.", data });
  } finally {
    active--;
  }
});

export default router;
