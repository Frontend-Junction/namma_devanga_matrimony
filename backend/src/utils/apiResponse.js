// Expected application errors. Messages must be safe to show to clients.
export class AppError extends Error {
  constructor(message, status = 400, code = "BAD_REQUEST") {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

export function sendSuccess(
  res,
  { status = 200, message = "Success", data = null } = {},
) {
  return res.status(status).json({
    success: true,
    message,
    data,
  });
}

export function sendError(
  res,
  {
    status = 500,
    message = "Internal server error.",
    code = "INTERNAL_SERVER_ERROR",
    errors = [],
  } = {},
) {
  return res.status(status).json({
    success: false,
    message,
    code,
    errors,
  });
}
