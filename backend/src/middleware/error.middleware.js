import { ZodError } from "zod";
import { AppError, sendError } from "../utils/apiResponse.js";

export function notFoundHandler(req, res) {
  return sendError(res, {
    status: 404,
    message: "The requested API endpoint was not found.",
    code: "NOT_FOUND",
  });
}

// Static messages prevent infrastructure and authentication diagnostics from
// leaking even when a new AppError contains an unsafe message by mistake.
const adminAuthMessages = Object.freeze({
  INVALID_EMAIL: "Enter a valid email address.",
  INVALID_PASSWORD: "Use a password of at least 10 characters and at most 128 UTF-8 bytes.",
  PASSWORD_MISMATCH: "Passwords must match.",
  INVALID_CREDENTIALS: "Invalid email, password or authentication code.",
  INVALID_LOGIN_INPUT: "Check your login details and try again.",
  INVALID_ADMIN_INPUT: "Check the required account details and try again.",
  ACCOUNT_UNAVAILABLE: "This account is unavailable.",
  ACCOUNT_EXISTS: "Unable to create this account. Check the details and try another email.",
  AUTH_RATE_LIMITED: "Too many requests. Please try again later.",
  ADMIN_CREATION_LIMITED: "Too many requests. Please try again later.",
  INVALID_SESSION: "Your session has expired. Please sign in again.",
  FORBIDDEN: "You are not authorized to perform this action.",
});

function administratorAuthPath(req) {
  const path = (req.originalUrl || req.url || "").split("?")[0].replace(/\/+$/, "").toLowerCase();
  return /^\/api\/v1\/(?:admin\/(?:setup|accounts)|auth\/admin\/login(?:-policy)?)$/.test(path);
}

function logFailure(req, error) {
  // Do not include request URLs, raw messages, stacks, credentials or bodies.
  const code = typeof error?.code === "string" && /^[A-Z0-9_]{1,64}$/.test(error.code)
    ? error.code : "UNKNOWN";
  console.error("API error:", { method: req.method, code });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  // Preserve development diagnostics in the backend console, not public UI.
  const production = process.env.NODE_ENV === "production";
  const adminAuth = administratorAuthPath(req);
  if (adminAuth) logFailure(req, error);

  if (production && adminAuth) {
    const status = error instanceof ZodError ? 400
      : error?.type === "entity.parse.failed" ? 400
      : error?.type === "entity.too.large" ? 413
      : error?.status ?? error?.statusCode;
    const validStatus = Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500;
    if (validStatus < 500 && error instanceof AppError && Object.hasOwn(adminAuthMessages, error.code)) {
      return sendError(res, { status: validStatus, code: error.code, message: adminAuthMessages[error.code] });
    }
    return sendError(res, {
      status: validStatus,
      code: validStatus === 429 ? "RATE_LIMITED" : "ADMIN_REQUEST_UNAVAILABLE",
      message: validStatus === 429 ? "Too many requests. Please try again later." : "Unable to complete this administrator request. Please contact your system administrator.",
    });
  }

  if (error instanceof ZodError) {
    return sendError(res, {
      status: 400,
      message: "Please correct the invalid fields.",
      code: "VALIDATION_ERROR",
      errors: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (error?.type === "entity.parse.failed") {
    return sendError(res, {
      status: 400,
      message: "Invalid JSON request body.",
      code: "INVALID_JSON",
    });
  }

  if (error?.type === "entity.too.large") {
    return sendError(res, {
      status: 413,
      message: "Request body is too large.",
      code: "PAYLOAD_TOO_LARGE",
    });
  }

  if (
    error instanceof AppError &&
    Number.isInteger(error.status) &&
    error.status >= 400 &&
    error.status <= 599
  ) {
    if (production && error.status >= 500) {
      logFailure(req, error);
      return sendError(res, {
        status: error.status,
        message: "Service temporarily unavailable. Please try again later.",
        code: "SERVICE_UNAVAILABLE",
      });
    }
    return sendError(res, {
      status: error.status,
      message: error.message,
      code: error.code,
    });
  }

  const status = error?.status ?? error?.statusCode;

  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return sendError(res, {
      status,
      message: "The request could not be processed.",
      code: "REQUEST_ERROR",
    });
  }

  // Never log request bodies, credentials, or raw database errors.
  if (!adminAuth) logFailure(req, error);

  return sendError(res);
}
