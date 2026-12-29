// Two public, illustrative Get Click Media contracts. Confirm actual account
// contract in onboarding. No automatic fallback or retries for paid sends.
const variants = {
  otp_guide: { path: "/sms/send", apiKeyHeader: true, digitsOnly: true, routing: "type" },
  bulk_v1: { path: "/v1/sms/send", apiKeyHeader: false, digitsOnly: false, routing: "route" },
};
const readField = (value, path) => path.split(".").reduce(
  (obj, key) => obj && typeof obj === "object" && Object.hasOwn(obj, key) ? obj[key] : undefined, value,
);

export async function sendGetClickMediaOtp(config, { destination, otp }, fetchImpl = fetch) {
  if (!config.GCM_ALLOW_PAID_SEND || !config.GCM_CONTRACT_CONFIRMED) throw new Error("Paid SMS not enabled.");
  if (!/^\+91[6-9]\d{9}$/.test(destination) || !/^\d{6}$/.test(otp)) throw new Error("Invalid SMS input.");
  const variant = variants[config.GCM_API_VARIANT];
  if (!variant) throw new Error("Invalid SMS contract.");
  const url = new URL(config.GCM_API_URL || "https://api.getclickmedia.com" + variant.path);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      !(url.hostname === "getclickmedia.com" || url.hostname.endsWith(".getclickmedia.com"))) throw new Error("Invalid SMS endpoint.");
  const message = config.GCM_MESSAGE_TEMPLATE.replace("{{OTP}}", otp);
  if (!/^[A-Za-z0-9 .,!?():;'\/+-]+$/.test(message) || message.length > 160) throw new Error("Invalid single-part SMS.");
  const body = {
    to: variant.digitsOnly ? destination.slice(1) : destination,
    message,
    senderId: config.GCM_SENDER_ID,
    templateId: config.GCM_TEMPLATE_ID,
    [variant.routing]: config.GCM_ROUTE_VALUE,
  };
  if (config.GCM_ENTITY_ID && ["entityId", "entity_id"].includes(config.GCM_ENTITY_ID_FIELD)) body[config.GCM_ENTITY_ID_FIELD] = config.GCM_ENTITY_ID;
  const response = await fetchImpl(url.href, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json", ...(variant.apiKeyHeader
      ? { "x-api-key": config.GCM_API_KEY } : { Authorization: "Bearer " + config.GCM_API_KEY }) },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("SMS provider rejected request.");
  const result = await response.json();
  const status = readField(result, config.GCM_RESPONSE_STATUS_FIELD);
  const id = readField(result, config.GCM_RESPONSE_ID_FIELD);
  const accepted = config.GCM_ACCEPTED_STATUSES.split(",").map(v => v.trim().toLowerCase());
  if (typeof status !== "string" || !accepted.includes(status.toLowerCase()) ||
      (typeof id !== "string" && typeof id !== "number") || !String(id).trim()) throw new Error("SMS acceptance not confirmed.");
  return { mode: "SMS" }; // Acceptance is not delivery; OTP entry proves possession.
}
