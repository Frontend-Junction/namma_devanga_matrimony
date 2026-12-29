import { AppError } from "../utils/apiResponse.js";
import { withTransaction } from "../utils/transaction.js";

// All real messages reserve a slot BEFORE network I/O. Rolling 24h avoids
// bursts around a calendar-day boundary. Count possibly billable failures too.
export async function reserveDeliverySlot(pool, config, channel, category) {
  if (!["email", "sms"].includes(channel) || !["SECURITY", "NOTIFICATION"].includes(category) ||
      (channel === "sms" && category !== "SECURITY")) throw new Error("Invalid delivery category.");
  return withTransaction(pool, async client => {
    // Use a stable per-schema/channel lock across all server instances.
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))",
      ["namma_devanga_matrimony.delivery", channel]);
    const { rows } = await client.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE category = $2)::int AS category_total
       FROM namma_devanga_matrimony.delivery_attempts
       WHERE channel = $1 AND reserved_at > clock_timestamp() - interval '24 hours'`,
      [channel, category]);
    const totalLimit = channel === "email" ? config.EMAIL_DAILY_LIMIT : config.SMS_DAILY_LIMIT;
    const categoryLimit = channel === "sms" ? totalLimit : category === "SECURITY"
      ? config.EMAIL_OTP_DAILY_LIMIT : config.EMAIL_NOTIFICATION_DAILY_LIMIT;
    if (rows[0].total >= totalLimit || rows[0].category_total >= categoryLimit) {
      throw new AppError("The message delivery limit is reached. Please try again later.", 429, "DELIVERY_QUOTA_EXHAUSTED");
    }
    const { rows: inserted } = await client.query(
      `INSERT INTO namma_devanga_matrimony.delivery_attempts(channel, category)
       VALUES ($1,$2) RETURNING attempt_id`, [channel, category]);
    return inserted[0].attempt_id;
  });
}

export async function recordDeliveryResult(pool, id, status) {
  if (!["ACCEPTED", "FAILED"].includes(status)) throw new Error("Invalid status.");
  await pool.query(
    `UPDATE namma_devanga_matrimony.delivery_attempts
     SET status = $2, completed_at = clock_timestamp()
     WHERE attempt_id = $1 AND status = 'RESERVED'`, [id, status]);
}

export async function withDeliveryQuota(pool, config, channel, category, send) {
  const id = await reserveDeliverySlot(pool, config, channel, category);
  let result;
  try { result = await send(); }
  catch (error) {
    try { await recordDeliveryResult(pool, id, "FAILED"); } catch { console.error("Delivery status write failed."); }
    throw error;
  }
  // A provider acceptance should not be retried just because audit write failed.
  try { await recordDeliveryResult(pool, id, "ACCEPTED"); } catch { console.error("Delivery status write failed."); }
  return result;
}
