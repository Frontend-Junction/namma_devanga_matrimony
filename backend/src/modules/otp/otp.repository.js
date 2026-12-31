const schema = "namma_devanga_matrimony";
const sessions = schema + ".registration_sessions";
const challenges = schema + ".otp_verifications";
const limits = schema + ".otp_rate_limits";

// SQL identifiers below are server-owned constants, not request input.
export async function insertSession(db, id, tokenHash, hours) {
  const { rows } = await db.query(
    `INSERT INTO ${sessions} (session_id, token_hash, expires_at)
     VALUES ($1, $2, clock_timestamp() + $3::integer * interval '1 hour')
     RETURNING session_id, expires_at`,
    [id, tokenHash, hours],
  );
  return rows[0];
}

export async function findSession(db, tokenHash, lock = false) {
  const { rows } = await db.query(
    `SELECT session_id, email, mobile, email_verified_at, mobile_verified_at,
            email_verification_mode, mobile_verification_mode, expires_at
     FROM ${sessions}
     WHERE token_hash = $1 AND consumed_at IS NULL AND expires_at > clock_timestamp()
     ${lock ? "FOR UPDATE" : ""}`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function incrementLimit(db, scope, subjectHash, seconds, limit) {
  const { rowCount } = await db.query(
    `INSERT INTO ${limits} AS b (scope, subject_hash, window_start, request_count)
     VALUES ($1, $2, to_timestamp(floor(extract(epoch FROM clock_timestamp()) / $3::integer) * $3::integer), 1)
     ON CONFLICT (scope, subject_hash, window_start)
     DO UPDATE SET request_count = b.request_count + 1
     WHERE b.request_count < $4::integer
     RETURNING request_count`,
    [scope, subjectHash, seconds, limit],
  );
  return rowCount === 1;
}

export async function findChallenge(db, sessionId, channel) {
  const { rows } = await db.query(
    `SELECT *, expires_at <= clock_timestamp() AS expired,
      extract(epoch FROM (clock_timestamp() - created_at))::double precision AS elapsed_seconds
     FROM ${challenges} WHERE session_id = $1 AND channel = $2`,
    [sessionId, channel],
  );
  return rows[0] ?? null;
}

const fields = {
  email: { destination: "email", verified: "email_verified_at", mode: "email_verification_mode" },
  mobile: { destination: "mobile", verified: "mobile_verified_at", mode: "mobile_verification_mode" },
};

function contactFields(channel) {
  if (!Object.hasOwn(fields, channel)) throw new Error("Unknown channel.");
  return fields[channel];
}

export async function setDestination(db, sessionId, channel, destination) {
  const col = contactFields(channel);
  await db.query(
    `UPDATE ${sessions}
      SET ${col.destination} = $2, ${col.verified} = NULL, ${col.mode} = NULL
      WHERE session_id = $1`,
    [sessionId, destination],
  );
}

export async function replaceChallenge(db, input) {
  const { rows } = await db.query(
    `INSERT INTO ${challenges}
       (otp_id, session_id, channel, destination, otp_digest, delivery_mode, status, created_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', clock_timestamp(),
             LEAST($7::timestamptz, clock_timestamp() + $8::integer * interval '1 second'))
     ON CONFLICT (session_id, channel) DO UPDATE SET
        otp_id = EXCLUDED.otp_id,
        destination = EXCLUDED.destination,
        otp_digest = EXCLUDED.otp_digest,
        delivery_mode = EXCLUDED.delivery_mode,
        status = 'PENDING', attempt_count = 0,
        created_at = EXCLUDED.created_at, expires_at = EXCLUDED.expires_at,
        sent_at = NULL, verified_at = NULL
     RETURNING expires_at`,
    [input.challengeId, input.sessionId, input.channel, input.destination, input.digest,
      input.deliveryMode, input.sessionExpiry, input.ttlSeconds],
  );
  return rows[0];
}

export async function markSent(db, challengeId) {
  const { rowCount } = await db.query(
    `UPDATE ${challenges} SET status = 'SENT', sent_at = clock_timestamp()
     WHERE otp_id = $1 AND status = 'PENDING' AND expires_at > clock_timestamp()`,
    [challengeId],
  );
  return rowCount === 1;
}

export async function markFailed(db, challengeId) {
  await db.query(
    `UPDATE ${challenges} SET status = 'FAILED', otp_digest = NULL
     WHERE otp_id = $1 AND status = 'PENDING'`, [challengeId],
  );
}

export async function markExpired(db, challengeId) {
  await db.query(
    `UPDATE ${challenges} SET status = 'EXPIRED', otp_digest = NULL
     WHERE otp_id = $1 AND status IN ('SENT', 'PENDING')`, [challengeId],
  );
}

export async function recordWrongAttempt(db, challengeId, count, locked) {
  await db.query(
    `UPDATE ${challenges} SET attempt_count = $2,
       status = CASE WHEN $3::boolean THEN 'LOCKED' ELSE 'SENT' END,
       otp_digest = CASE WHEN $3::boolean THEN NULL ELSE otp_digest END
     WHERE otp_id = $1 AND status = 'SENT'`,
    [challengeId, count, locked],
  );
}

export async function confirmChallenge(db, challenge) {
  const col = contactFields(challenge.channel);
  // Caller holds the session lock. Recheck expiry at the actual write.
  const { rows } = await db.query(
    `UPDATE ${challenges}
      SET status = 'VERIFIED', otp_digest = NULL, verified_at = clock_timestamp()
      WHERE otp_id = $1 AND status = 'SENT' AND expires_at > clock_timestamp()
      RETURNING verified_at`,
    [challenge.otp_id],
  );
  if (!rows.length) return false;

  const result = await db.query(
    `UPDATE ${sessions}
       SET ${col.verified} = $2, ${col.mode} = $3
       WHERE session_id = $1 AND ${col.destination} = $4
       AND consumed_at IS NULL AND expires_at > clock_timestamp()`,
    [challenge.session_id, rows[0].verified_at, challenge.delivery_mode, challenge.destination],
  );
  if (result.rowCount !== 1) throw new Error("Registration proof no longer valid.");
  return true;
}

export async function consumeSession(db, sessionId) {
  const result = await db.query(
    `UPDATE ${sessions} SET consumed_at = clock_timestamp()
     WHERE session_id = $1 AND consumed_at IS NULL AND expires_at > clock_timestamp()
       AND email_verified_at IS NOT NULL AND mobile_verified_at IS NOT NULL`,
    [sessionId],
  );
  return result.rowCount === 1;
}

// Persistent across resends/new browser sessions; lock this row inside the transaction.
export async function getContactAttempts(db, hash) {
  const { rows } = await db.query(`INSERT INTO ${schema}.otp_contact_attempts AS a(subject_hash,attempt_count,expires_at)
    VALUES ($1,0,clock_timestamp()+interval '1 hour')
    ON CONFLICT(subject_hash) DO UPDATE SET
      attempt_count=CASE WHEN a.expires_at<=clock_timestamp() THEN 0 ELSE a.attempt_count END,
      expires_at=CASE WHEN a.expires_at<=clock_timestamp() THEN EXCLUDED.expires_at ELSE a.expires_at END
    RETURNING attempt_count`, [hash]);
  return rows[0].attempt_count;
}
export async function setContactAttempts(db, hash, attempts) {
  await db.query(`UPDATE ${schema}.otp_contact_attempts SET attempt_count=$2,
    expires_at=CASE WHEN $2=3 THEN clock_timestamp()+interval '1 hour' ELSE expires_at END WHERE subject_hash=$1`,[hash, attempts]);
}
