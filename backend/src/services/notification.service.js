// Trusted event queue for later admin, interests, payments and membership modules.
// Pass the SAME transaction client as the trusted event write. No public endpoint.
import { normalizeEmail } from "../utils/contact.js";

const templates = Object.freeze({
  PROFILE_APPROVED: ["Your matrimony profile is approved!", "Congratulations! Your Namma Devanga Matrimony profile has been approved. You can now sign in and browse profiles."],
  PROFILE_REJECTED: ["Update on your matrimony profile", "Your profile was not approved. Please contact support to learn what needs to be corrected."],
  INTEREST_RECEIVED: ["You have received a new interest!", "Someone has sent an interest in your matrimony profile. Sign in to view and respond."],
  INTEREST_ACCEPTED: ["Your interest has been accepted!", "Sign in to view the accepted interest."],
  PAYMENT_SUCCESS: ["Payment successful", "Your membership payment has been confirmed. Sign in to view your payment receipt and membership details."],
  PAYMENT_FAILED: ["Payment unsuccessful", "Your payment was not completed. Sign in to check its status before making another attempt."],
  PLAN_EXPIRING_7D: ["Membership expires in 7 days", "Sign in to review your plan and renewal options."],
  PLAN_EXPIRING_1D: ["Membership expires tomorrow", "Sign in to review your plan and renewal options."],
  PLAN_EXPIRED: ["Your membership has expired", "Sign in to view your membership status and available plans."],
});

export function getNotificationTemplate(eventType) {
  if (!Object.hasOwn(templates, eventType)) throw new Error("Unsupported notification event.");
  const [subject, text] = templates[eventType];
  return { subject, text: text + "\n\nNamma Devanga Matrimony Team" };
}

export async function queueNotification(client, { to, eventType, eventId }) {
  getNotificationTemplate(eventType);
  const recipient = normalizeEmail(to);
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(recipient) || recipient.length > 254 ||
      typeof eventId !== "string" || !eventId.trim() || eventId.length > 150) throw new Error("Invalid notification input.");
  const { rows } = await client.query(
    `INSERT INTO namma_devanga_matrimony.email_notification_queue
       (recipient,event_type,event_id,interest_day)
     VALUES ($1,$2,$3,CASE WHEN $2='INTEREST_RECEIVED'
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
