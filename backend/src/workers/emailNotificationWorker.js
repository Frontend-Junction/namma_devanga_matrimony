import pool, { closeDatabase } from "../config/database.js";
import { env } from "../config/environment.js";
import { sendEmail, emailDeliveryMode } from "../services/email.service.js";
import { getNotificationTemplate } from "../services/notification.service.js";

let stopping = false;
let pauseTimer, wake;
function stop() {
  stopping = true;
  if (pauseTimer) clearTimeout(pauseTimer);
  wake?.();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

async function dispatchOne() {
  emailDeliveryMode(); // don't claim anything when disabled
  // Interest notifications describe the first received interest of the IST day.
  // Do not send stale interest mail tomorrow as well as tomorrow's new interest.
  await pool.query(`UPDATE namma_devanga_matrimony.email_notification_queue
    SET status='SKIPPED', completed_at=clock_timestamp()
    WHERE status='PENDING' AND event_type='INTEREST_RECEIVED'
      AND interest_day < (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date`);
  const { rows } = await pool.query(
    `WITH next AS (
      SELECT notification_id FROM namma_devanga_matrimony.email_notification_queue
      WHERE status='PENDING' AND available_at <= clock_timestamp()
        AND (event_type <> 'INTEREST_RECEIVED' OR interest_day = (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
      ORDER BY CASE WHEN event_type IN ('PROFILE_APPROVED','PROFILE_REJECTED','PAYMENT_SUCCESS','PAYMENT_FAILED') THEN 0
        WHEN event_type LIKE 'PLAN_%' THEN 1 ELSE 2 END, notification_id LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    UPDATE namma_devanga_matrimony.email_notification_queue q
    SET status='SENDING', claimed_at=clock_timestamp()
    FROM next WHERE q.notification_id=next.notification_id
    RETURNING q.notification_id,q.recipient,q.event_type`);
  const row = rows[0];
  if (!row) return false;
  let outcome;
  const enabledEvents = new Set(env.EMAIL_NOTIFICATION_EVENTS.split(",").map(v => v.trim()).filter(Boolean));
  if (!enabledEvents.has(row.event_type)) {
    outcome = "SKIPPED";
  } else try {
    const result = await sendEmail({to:row.recipient,...getNotificationTemplate(row.event_type)});
    outcome = result.mode === "DEV" ? "SIMULATED" : "SENT";
  } catch (error) {
    // A quota failure happens BEFORE sending; safe to defer.
    if (error?.code === "DELIVERY_QUOTA_EXHAUSTED") {
      await pool.query(`UPDATE namma_devanga_matrimony.email_notification_queue
        SET status='PENDING', available_at=clock_timestamp()+interval '1 hour', claimed_at=NULL
        WHERE notification_id=$1 AND status='SENDING'`, [row.notification_id]);
      return false;
    }
    // Ambiguous network failures are not retried automatically (avoid duplicate emails).
    outcome = "FAILED";
    console.error("Notification delivery failed; review queue status.");
  }
  await pool.query(`UPDATE namma_devanga_matrimony.email_notification_queue
    SET status=$2, completed_at=clock_timestamp()
    WHERE notification_id=$1 AND status='SENDING'`, [row.notification_id,outcome]);
  return true;
}

try {
  if (env.EMAIL_MODE === "disabled") throw new Error("Email is disabled.");
  do {
    for (let i=0; i<20 && !stopping; i++) {
      if (!(await dispatchOne())) break;
    }
    if (process.argv.includes("--once") || stopping) break;
    await new Promise(resolve => { wake=resolve; pauseTimer=setTimeout(resolve,env.EMAIL_WORKER_POLL_MS); });
    wake=undefined; pauseTimer=undefined;
  } while (!stopping);
} catch {
  console.error("Email worker stopped. Check configuration and database.");
  process.exitCode = 1;
} finally { await closeDatabase(); }
