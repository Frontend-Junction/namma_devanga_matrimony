import { ZodError } from "zod";
import { AppError, sendError } from "../utils/apiResponse.js";

export function notFoundHandler(req, res) {
  return sendError(res, {
    status: 404,
    message: "The requested API endpoint was not found.",
    code: "NOT_FOUND",
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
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
  console.error("Unexpected API error:", {
    method: req.method,
    code: error?.code ?? "UNKNOWN",
  });

  return sendError(res);
}
