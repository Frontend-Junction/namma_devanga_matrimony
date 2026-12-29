// The current UI uses 10-digit Indian mobile numbers.
export function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function normalizeMobile(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (/^[6-9][0-9]{9}$/.test(trimmed)) return "+91" + trimmed;
  return /^\+91[6-9][0-9]{9}$/.test(trimmed) ? trimmed : "";
}
