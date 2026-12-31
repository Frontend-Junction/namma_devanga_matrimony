import nodemailer from "nodemailer";
import { env } from "../config/environment.js";
import pool from "../config/database.js";
import { AppError } from "../utils/apiResponse.js";
import { withDeliveryQuota } from "./deliveryQuota.service.js";
import { loadTemplate, renderEmail } from "../modules/notifications/emailTemplates.js";

let transport;
export function emailDeliveryMode() {
  if (["gmail", "brevo"].includes(env.EMAIL_MODE)) return "SMTP";
  if (env.EMAIL_MODE === "console" && env.NODE_ENV !== "production") return "DEV";
  throw new AppError("Email delivery is not configured.", 503, "EMAIL_UNAVAILABLE");
}

function getTransport() {
  if (transport) return transport;
  const brevo = env.EMAIL_MODE === "brevo";
  transport = nodemailer.createTransport({
    host: brevo ? "smtp-relay.brevo.com" : "smtp.gmail.com",
    port: 465, secure: true,
    auth: { user: brevo ? env.BREVO_SMTP_USER : env.GMAIL_USER,
      pass: brevo ? env.BREVO_SMTP_KEY : env.GMAIL_APP_PASSWORD },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    disableFileAccess: true, disableUrlAccess: true,
    tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
  });
  return transport;
}

// Private service only. Do not expose a generic send email API.
export async function sendEmail({ to, subject, text, html, category = "NOTIFICATION" }) {
  const mode = emailDeliveryMode();
  if (mode === "DEV") {
    console.info("[DEV EMAIL] Simulated notification:", subject);
    return { mode };
  }
  return withDeliveryQuota(pool, env, "email", category, async () => {
    const info = await getTransport().sendMail({
      from: { name: env.EMAIL_FROM_NAME, address: env.EMAIL_MODE === "brevo" ? env.EMAIL_FROM_ADDRESS : env.GMAIL_USER },
      to, subject, text, html,
    });
    if (info.accepted?.length !== 1 || info.rejected?.length) throw new Error("SMTP recipient not accepted.");
    return { mode };
  });
}

export async function sendEmailOtp({ destination, otp, challengeId }) {
  const mode=emailDeliveryMode();
  const rendered=renderEmail(await loadTemplate(pool,"EMAIL_OTP"),{otp},{
    origin:env.FRONTEND_URL,production:env.NODE_ENV==="production",brand:env.EMAIL_FROM_NAME,
  });
  if (mode === "DEV") {
    console.info(`[LOCAL TEST ONLY] Email OTP (${challengeId}): ${otp}`);
    console.info("[DEV EMAIL] Simulated notification:",rendered.subject);
    return;
  }
  await sendEmail({to:destination,...rendered,category:"SECURITY"});
}
