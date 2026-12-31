import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

// Load backend/.env, regardless of the working directory.
config({
  path: fileURLToPath(new URL("../../.env", import.meta.url)),
  quiet: true,
});

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  FRONTEND_URL: z.string().refine((value) => {
    try {
      const url = new URL(value);
      return (
        ["http:", "https:"].includes(url.protocol) &&
        url.origin === value
      );
    } catch {
      return false;
    }
  }, "Enter a valid frontend origin without a trailing slash."),

  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  DB_NAME: z.literal("namma_matrimony"),
  DB_SCHEMA: z.literal("namma_devanga_matrimony"),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_SSL: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),

  OTP_HMAC_SECRET: z.string().regex(/^[a-fA-F0-9]{64}$/),
  EMAIL_MODE: z.enum(["console", "brevo", "gmail", "disabled"]).default("console"),
  BREVO_SMTP_USER: z.string().trim().default(""),
  BREVO_SMTP_KEY: z.string().default(""),
  EMAIL_FROM_ADDRESS: z.string().trim().default(""),
  EMAIL_FROM_NAME: z.string().trim().min(1).max(100).default("Namma Devanga Matrimony"),
  EMAIL_DAILY_LIMIT: z.coerce.number().int().min(1).max(280).default(280),
  EMAIL_NOTIFICATION_DAILY_LIMIT: z.coerce.number().int().min(0).max(280).default(60),
  EMAIL_NOTIFICATION_EVENTS: z.string().default("PROFILE_APPROVED,PROFILE_REJECTED,INTEREST_RECEIVED,INTEREST_ACCEPTED,PAYMENT_SUCCESS,PAYMENT_FAILED,REFUND_SUCCESS,PLAN_EXPIRING_7D,PLAN_EXPIRING_1D,PLAN_EXPIRED"),
  EMAIL_INTEREST_DIGEST_HOUR_IST: z.coerce.number().int().min(0).max(23).default(9),
  EMAIL_PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(30).default(15),
  EMAIL_WORKER_POLL_MS: z.coerce.number().int().min(1000).max(600000).default(30000),
  SMS_MODE: z.enum(["console", "getclickmedia", "disabled"]).default("console"),
  SMS_DAILY_LIMIT: z.coerce.number().int().min(1).max(10000).default(50),
  GCM_ALLOW_PAID_SEND: z.enum(["true", "false"]).default("false").transform(v => v === "true"),
  GCM_CONTRACT_CONFIRMED: z.enum(["true", "false"]).default("false").transform(v => v === "true"),
  GCM_API_VARIANT: z.enum(["otp_guide", "bulk_v1"]).default("otp_guide"),
  GCM_API_URL: z.string().trim().default(""),
  GCM_API_KEY: z.string().default(""),
  GCM_SENDER_ID: z.string().trim().default(""),
  GCM_TEMPLATE_ID: z.string().trim().default(""),
  GCM_MESSAGE_TEMPLATE: z.string().default(""),
  GCM_ROUTE_VALUE: z.string().trim().min(1).default("transactional"),
  GCM_ENTITY_ID: z.string().trim().default(""),
  GCM_ENTITY_ID_FIELD: z.enum(["entityId", "entity_id", ""]).default(""),
  GCM_RESPONSE_ID_FIELD: z.string().regex(/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)*$/).default("messageId"),
  GCM_RESPONSE_STATUS_FIELD: z.string().regex(/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)*$/).default("status"),
  GCM_ACCEPTED_STATUSES: z.string().trim().min(1).default("queued,accepted,sent,delivered"),
  PAYMENT_MODE: z.enum(["disabled", "test", "live"]).default("disabled"),
  GMAIL_USER: z.string().default(""),
  GMAIL_APP_PASSWORD: z.string().default("").transform((v) => v.replace(/\s+/g, "")),
  EMAIL_OTP_DAILY_LIMIT: z.coerce.number().int().min(1).max(280).default(200),
}).superRefine((value, ctx) => {
  const invalid = (field, message) => ctx.addIssue({
    code: "custom", path: [field], message,
  });

  if (value.NODE_ENV === "production") {
    if (!value.FRONTEND_URL.startsWith("https://")) invalid("FRONTEND_URL", "Production email links require HTTPS.");
    if (value.EMAIL_MODE === "console") invalid("EMAIL_MODE", "Console delivery is development-only.");
    if (value.SMS_MODE === "console") invalid("SMS_MODE", "Console delivery is development-only.");
  }

  const allowedEvents = new Set(["PROFILE_APPROVED","PROFILE_REJECTED","INTEREST_RECEIVED","INTEREST_ACCEPTED","PAYMENT_SUCCESS","PAYMENT_FAILED","REFUND_SUCCESS","PLAN_EXPIRING_7D","PLAN_EXPIRING_1D","PLAN_EXPIRED"]);
  if (value.EMAIL_NOTIFICATION_EVENTS.split(",").map(v => v.trim()).filter(Boolean).some(v => !allowedEvents.has(v))) {
    invalid("EMAIL_NOTIFICATION_EVENTS", "Unknown email notification event.");
  }
  if (value.EMAIL_OTP_DAILY_LIMIT + value.EMAIL_NOTIFICATION_DAILY_LIMIT > value.EMAIL_DAILY_LIMIT) {
    invalid("EMAIL_DAILY_LIMIT", "Combined security and notification limits must fit the total limit.");
  }
  if (value.NODE_ENV !== "production" && value.PAYMENT_MODE === "live") {
    invalid("PAYMENT_MODE", "Live payments require production.");
  }
  if (value.NODE_ENV === "production" && value.PAYMENT_MODE === "test") {
    invalid("PAYMENT_MODE", "Test payment accounts must not be used in production.");
  }
  if (value.EMAIL_MODE === "brevo") {
    if (!value.BREVO_SMTP_USER || !value.BREVO_SMTP_KEY) invalid("BREVO_SMTP_KEY", "Brevo SMTP credentials required.");
    if (!z.string().email().safeParse(value.EMAIL_FROM_ADDRESS).success) invalid("EMAIL_FROM_ADDRESS", "Verified sender required.");
  }
  if (value.SMS_MODE === "getclickmedia") {
    if (!value.GCM_ALLOW_PAID_SEND) invalid("GCM_ALLOW_PAID_SEND", "Explicit paid SMS opt-in required.");
    if (!value.GCM_CONTRACT_CONFIRMED) invalid("GCM_CONTRACT_CONFIRMED", "Confirm exact account API contract first.");
    if (!value.GCM_API_KEY.trim()) invalid("GCM_API_KEY", "API key required.");
    if (!/^[A-Za-z0-9]{3,12}$/.test(value.GCM_SENDER_ID)) invalid("GCM_SENDER_ID", "Approved sender required.");
    if (!/^\d+$/.test(value.GCM_TEMPLATE_ID)) invalid("GCM_TEMPLATE_ID", "Approved DLT template ID required.");
    const sample = value.GCM_MESSAGE_TEMPLATE.replace("{{OTP}}", "123456");
    if ((value.GCM_MESSAGE_TEMPLATE.match(/\{\{OTP\}\}/g) || []).length !== 1 ||
        !/^[A-Za-z0-9 .,!?():;'\/+-]+$/.test(sample) || sample.length > 160) {
      invalid("GCM_MESSAGE_TEMPLATE", "Use an exact approved, single-part ASCII template with one {{OTP}}.");
    }
    if (Boolean(value.GCM_ENTITY_ID) !== Boolean(value.GCM_ENTITY_ID_FIELD)) invalid("GCM_ENTITY_ID", "Set both entity fields or neither.");
    if (value.GCM_API_URL) {
      try {
        const url = new URL(value.GCM_API_URL);
        if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
            !(url.hostname === "getclickmedia.com" || url.hostname.endsWith(".getclickmedia.com"))) throw new Error();
      } catch { invalid("GCM_API_URL", "Use the provider's confirmed HTTPS endpoint, without credentials or query."); }
    }
  }
  if (value.EMAIL_MODE === "gmail") {
    if (!z.string().email().safeParse(value.GMAIL_USER).success) invalid("GMAIL_USER", "A valid sender email is required.");
    if (value.GMAIL_APP_PASSWORD.length !== 16) invalid("GMAIL_APP_PASSWORD", "A Gmail app password is required.");
  }
});

const result = environmentSchema.safeParse(process.env);

if (!result.success) {
  const fields = result.error.issues.map(
    (issue) => issue.path.join(".") || "environment",
  );
  throw new Error(
    `Missing or invalid environment configuration: ${fields.join(", ")}`,
  );
}

export const env = Object.freeze(result.data);
