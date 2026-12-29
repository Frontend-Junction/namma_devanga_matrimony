import { AppError } from "../../utils/apiResponse.js";

// No public endpoint in this batch. The future payment order service accepts
// only the server-selected account, never a browser-supplied merchant choice.
export async function getPrimaryPaymentAccount(db, mode) {
  if (!["test", "live"].includes(mode)) throw new AppError("Payments are disabled.", 503, "PAYMENTS_DISABLED");
  const { rows } = await db.query(
    `SELECT payment_account_id, account_code, provider_code, environment, merchant_reference
     FROM namma_devanga_matrimony.payment_gateway_accounts
     WHERE environment=$1 AND is_enabled AND is_primary`, [mode]);
  if (rows.length !== 1) throw new AppError("No primary payment account is configured.", 503, "PAYMENT_ACCOUNT_UNAVAILABLE");
  return rows[0];
}

// Future gateway adapter will validate required fields and test/live credentials.
// This function is deliberately NOT a payment gateway implementation.
export function readPaymentAccountCredentials(account, source = process.env) {
  if (!account || !/^[A-Z][A-Z0-9_]{0,39}$/.test(account.account_code)) {
    throw new AppError("Payment account is unavailable.", 503, "PAYMENT_ACCOUNT_UNAVAILABLE");
  }
  try {
    const credential = JSON.parse(source["PAYMENT_ACCOUNT_" + account.account_code] ?? "");
    if (!credential || typeof credential !== "object" || Array.isArray(credential) ||
        Object.keys(credential).length === 0) throw new Error();
    return credential; // server internal only, never log or return through an API
  } catch {
    throw new AppError("Payment account credentials are not configured.", 503, "PAYMENT_ACCOUNT_UNAVAILABLE");
  }
}
