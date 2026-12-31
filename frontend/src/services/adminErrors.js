// Never display raw server/JavaScript messages on the administrator auth screen.
// The allowlist only includes messages written for end users.
const messages = Object.freeze({
  NETWORK: "Unable to connect. Please try again.",
  INVALID_EMAIL: "Enter a valid email address.",
  INVALID_PASSWORD: "Use a password of at least 10 characters and at most 128 UTF-8 bytes.",
  PASSWORD_MISMATCH: "Passwords must match.",
  INVALID_CREDENTIALS: "Invalid email, password or authentication code.",
  INVALID_LOGIN_INPUT: "Check your login details and try again.",
  INVALID_ADMIN_INPUT: "Check the required account details and try again.",
  ACCOUNT_UNAVAILABLE: "This account is unavailable. Please contact support.",
  ACCOUNT_EXISTS: "Unable to create this account. Check the details and try another email.",
  ADMIN_CREATION_LIMITED: "Too many requests. Please try again later.",
  AUTH_RATE_LIMITED: "Too many sign-in attempts. Please try again later.",
  AUTH_BUSY: "Sign-in is temporarily unavailable. Please try again later.",
  ADMIN_CREATION_BUSY: "Unable to create an administrator right now. Please try again later.",
  INVALID_SESSION: "Your session has expired. Please sign in again.",
});

export function adminAuthError(error, create = false) {
  if (error?.status === 429) return "Too many requests. Please try again later.";
  if (Object.hasOwn(messages, error?.code)) return messages[error.code];
  return create
    ? "Unable to create administrator. Please contact your system administrator for assistance."
    : "Unable to sign in. Please try again or contact your system administrator.";
}
