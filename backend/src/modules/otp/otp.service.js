import { randomUUID } from "node:crypto";
import { AppError } from "../../utils/apiResponse.js";
import {
  OTP_POLICY, createOtp, createSessionToken, hashSessionToken,
  digestOtp, equalDigest, hashRateLimitKey,
} from "../../utils/otp.js";
import { withTransaction } from "../../utils/transaction.js";
import * as defaultRepo from "./otp.repository.js";

const invalidSession = () => new AppError(
  "Your verification session is invalid or expired. Start a new session.",
  401, "INVALID_REGISTRATION_SESSION",
);

export function createOtpService({ pool, secret, nodeEnv, dailyEmailLimit, dailySmsLimit = 50, delivery, repo = defaultRepo }) {
  const limit = async (db, scope, subject, seconds, max) => {
    const allowed = await repo.incrementLimit(db, scope, hashRateLimitKey(secret, scope, subject), seconds, max);
    if (!allowed) throw new AppError("Too many verification requests. Please try again later.", 429, "RATE_LIMITED");
  };

  const contactKey = (channel,destination) => hashRateLimitKey(secret,"otp-contact-attempts-"+channel,destination);
  const lockMessage = channel => "Three incorrect codes. Use a different "+(channel==="email"?"email address":"mobile number")+" or try again in one hour.";
  const requireSession = async (db, token, lock = false) => {
    const session = await repo.findSession(db, hashSessionToken(token), lock);
    if (!session) throw invalidSession();
    return session;
  };

  function channelStatus(session, channel) {
    const mode = session[`${channel}_verification_mode`];
    const complete = Boolean(session[`${channel}_verified_at`]);
    return {
      verified: complete && (nodeEnv !== "production" || mode !== "DEV"),
      verificationMode: complete ? mode : null,
      realContactVerified: complete && (channel === "email" ? mode === "SMTP" : mode === "SMS"),
    };
  }

  return {
    async startSession(ip) {
      await limit(pool, "registration-ip", ip, 3600, 15);
      const token = createSessionToken();
      const row = await repo.insertSession(pool, randomUUID(), hashSessionToken(token), OTP_POLICY.sessionHours);
      return { registrationToken: token, expiresAt: row.expires_at };
    },

    async getStatus(token, ip) {
      await limit(pool, "status-ip", ip, 60, 60);
      const session = await requireSession(pool, token);
      return {
        email: channelStatus(session, "email"),
        mobile: channelStatus(session, "mobile"),
        expiresAt: session.expires_at,
      };
    },

    async send({ token, channel, destination, ip }) {
      await limit(pool, "send-ip", ip, 3600, 25);
      const deliveryMode = delivery.getMode(channel);

      // Reserve and commit before any external network call.
      const reservation = await withTransaction(pool, async (client) => {
        const session = await requireSession(client, token, true);
        const status = channelStatus(session, channel);
        if (session[channel] === destination && status.verified && status.verificationMode === deliveryMode) {
          return { alreadyVerified: true, ...status };
        }

        const attempts = await repo.getContactAttempts(client, contactKey(channel,destination));
        if (attempts >= OTP_POLICY.maxAttempts) throw new AppError(lockMessage(channel),429,"OTP_LOCKED");
        const previous = await repo.findChallenge(client, session.session_id, channel);
        if (previous && previous.destination === destination && previous.elapsed_seconds < OTP_POLICY.resendSeconds) {
          throw new AppError("Please wait 60 seconds before requesting another code.", 429, "OTP_COOLDOWN");
        }

        await limit(client, "send-destination-" + channel, destination, 3600, 5);
        await limit(client, "send-session-" + channel, session.session_id, 3600, 5);
        await limit(client, "send-global-" + channel, "all", 86400, channel === "email" ? dailyEmailLimit : dailySmsLimit);

        const challengeId = randomUUID();
        const otp = createOtp();
        await repo.setDestination(client, session.session_id, channel, destination);
        const { expires_at } = await repo.replaceChallenge(client, {
          challengeId, sessionId: session.session_id, channel, destination, deliveryMode,
          digest: digestOtp(secret, { sessionId: session.session_id, challengeId, channel, destination, otp }),
          sessionExpiry: session.expires_at,
          ttlSeconds: OTP_POLICY.ttlSeconds,
        });
        return { challengeId, channel, destination, deliveryMode, otp, expiresAt: expires_at };
      });

      if (reservation.alreadyVerified) return { channel, ...reservation };

      try {
        await delivery.send(reservation);
      } catch (error) {
        try { await repo.markFailed(pool, reservation.challengeId); } catch {
          console.error("OTP failure state could not be persisted.");
        }
        if (error instanceof AppError && error.code === "DELIVERY_QUOTA_EXHAUSTED") throw error;
        console.error("OTP provider did not accept delivery:", channel);
        throw new AppError("The verification code could not be delivered. Please try again later.", 503, "OTP_DELIVERY_FAILED");
      }

      if (!(await repo.markSent(pool, reservation.challengeId))) {
        throw new AppError("This verification request expired or was replaced. Request a new code.", 409, "OTP_REPLACED");
      }

      return {
        channel, challengeId: reservation.challengeId, deliveryMode,
        simulated: deliveryMode === "DEV", expiresAt: reservation.expiresAt,
        resendAfterSeconds: OTP_POLICY.resendSeconds,
        maxAttempts: OTP_POLICY.maxAttempts,
      };
    },

    async verify({ token, channel, otp, ip }) {
      // Count IP attempts even when the session token is invalid.
      await limit(pool, "verify-ip", ip, 3600, 60);

      const result = await withTransaction(pool, async (client) => {
        const session = await requireSession(client, token, true);
        const challenge = await repo.findChallenge(client, session.session_id, channel);
        const error = (message, status, code) => ({ error: new AppError(message, status, code) });

        if (challenge?.status === "LOCKED") return error(lockMessage(channel),429,"OTP_LOCKED");
        if (!challenge || challenge.status !== "SENT") {
          return error("Request a new verification code first.", 400, "OTP_NOT_ACTIVE");
        }
        if (challenge.expired) {
          await repo.markExpired(client, challenge.otp_id);
          return error("The verification code has expired.", 400, "OTP_EXPIRED");
        }

        if (nodeEnv === "production" && challenge.delivery_mode === "DEV") {
          return error("Test verification is not allowed in production.", 400, "TEST_OTP_DISABLED");
        }
        if (session[channel] !== challenge.destination) {
          return error("The contact details changed. Request a new code.", 400, "OTP_CONTACT_CHANGED");
        }

        const key = contactKey(channel,challenge.destination);
        const previousAttempts = await repo.getContactAttempts(client,key);
        if(previousAttempts >= OTP_POLICY.maxAttempts) return error(lockMessage(channel),429,"OTP_LOCKED");
        const calculated = digestOtp(secret, {
          sessionId: session.session_id, challengeId: challenge.otp_id,
          channel, destination: challenge.destination, otp,
        });

        if (!equalDigest(challenge.otp_digest, calculated)) {
          const attempts = previousAttempts + 1;
          await repo.setContactAttempts(client,key,attempts);
          const locked = attempts >= OTP_POLICY.maxAttempts;
          await repo.recordWrongAttempt(client, challenge.otp_id, attempts, locked);
          // Return an error object, so the increment commits instead of rolling back.
          return error(locked ? lockMessage(channel) : "Incorrect verification code. "+(OTP_POLICY.maxAttempts-attempts)+" attempt(s) remaining.",
            locked ? 429 : 400, locked ? "OTP_LOCKED" : "INVALID_OTP");
        }

        if (!(await repo.confirmChallenge(client, challenge))) {
          await repo.markExpired(client, challenge.otp_id);
          return error("The verification code has expired.", 400, "OTP_EXPIRED");
        }

        await repo.setContactAttempts(client,key,0);
        return {
          channel, verified: true, verificationMode: challenge.delivery_mode,
          realContactVerified: channel === "email" ? challenge.delivery_mode === "SMTP" : challenge.delivery_mode === "SMS",
        };
      });

      if (result.error) throw result.error;
      return result;
    },
  };
}
