// Trusted event queue. Legacy getNotificationTemplate is an event allowlist and
// compatibility text helper; actual delivery uses DB templates in Batch 13.
// Pass the SAME transaction client as the trusted event write. No public endpoint.
import { normalizeEmail } from "../utils/contact.js";

import { EVENT_CODES,sampleTemplate } from "../modules/notifications/emailTemplates.js";
const events=new Set(EVENT_CODES.filter(code=>!["EMAIL_OTP","PASSWORD_RESET"].includes(code)));

// Compatibility helper only. Real email rendering always loads from PostgreSQL.
export function getNotificationTemplate(eventType) {
  if (!events.has(eventType)) throw new Error("Unsupported notification event.");
  const template=sampleTemplate(eventType);
  return {subject:template.subject,text:template.body.replaceAll("{{name}}","Member")+"\n\nNamma Devanga Matrimony Team"};
}

export async function queueNotification(client, { to, eventType, eventId }) {
  if (!events.has(eventType)) throw new Error("Unsupported notification event.");
  const recipient = normalizeEmail(to);
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(recipient) || recipient.length > 254 ||
      typeof eventId !== "string" || !eventId.trim() || eventId.length > 150) throw new Error("Invalid notification input.");
  const { rows } = await client.query(
    `INSERT INTO namma_devanga_matrimony.email_notification_queue
       (recipient,event_type,event_id,interest_day)
     VALUES ($1,$2::varchar,$3,CASE WHEN $2::varchar='INTEREST_RECEIVED'
       THEN (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date ELSE NULL END)
     ON CONFLICT DO NOTHING RETURNING notification_id`, [recipient,eventType,eventId]);
  return { queued: rows.length === 1, notificationId: rows[0]?.notification_id ?? null };
}

// New internal API is (client, to, eventId). Event ID must identify one genuine
// persisted business event; reuse it on retries. Registration receipt is off.
export const sendBiodataSubmittedEmail = async () => ({ queued: false, reason: "DISABLED_BY_POLICY" });
export const sendProfileApprovedEmail = (client,to,eventId) => queueNotification(client,{to,eventId,eventType:"PROFILE_APPROVED"});
export const sendProfileRejectedEmail = (client,to,eventId) => queueNotification(client,{to,eventId,eventType:"PROFILE_REJECTED"});
export const sendInterestReceivedEmail = (client,to,eventId) => queueNotification(client,{to,eventId,eventType:"INTEREST_RECEIVED"});
export const sendInterestAcceptedEmail = (client,to,eventId) => queueNotification(client,{to,eventId,eventType:"INTEREST_ACCEPTED"});
export const sendPaymentSuccessEmail = (client,to,eventId) => queueNotification(client,{to,eventId,eventType:"PAYMENT_SUCCESS"});
export const sendPaymentFailedEmail = (client,to,eventId) => queueNotification(client,{to,eventId,eventType:"PAYMENT_FAILED"});
