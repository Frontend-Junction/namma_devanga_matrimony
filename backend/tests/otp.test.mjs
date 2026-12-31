import test from "node:test";
import assert from "node:assert/strict";
import { createOtp, createSessionToken, hashSessionToken, digestOtp, equalDigest } from "../src/utils/otp.js";
import { hashPassword, verifyPassword } from "../src/utils/password.js";
import { normalizeMobile, normalizeEmail } from "../src/utils/contact.js";
import { createOtpService } from "../src/modules/otp/otp.service.js";

const secret = "a".repeat(64);

test("six-digit OTPs and random session tokens are well-formed", () => {
  for (let i = 0; i < 100; i++) assert.match(createOtp(), /^\d{6}$/);
  const token = createSessionToken();
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.match(hashSessionToken(token), /^[a-f0-9]{64}$/);
  assert.notEqual(token, createSessionToken());
});

test("OTP HMAC is bound to session, challenge, channel and destination", () => {
  const input = { sessionId: "session", challengeId: "challenge", channel: "email", destination: "user@example.test", otp: "012345" };
  const digest = digestOtp(secret, input);
  assert.equal(equalDigest(digest, digestOtp(secret, input)), true);
  for (const [field, value] of Object.entries({ sessionId: "another", challengeId: "another", channel: "mobile", destination: "other@example.test", otp: "012346" })) {
    assert.equal(equalDigest(digest, digestOtp(secret, { ...input, [field]: value })), false);
  }
  assert.equal(equalDigest(digest, "bad"), false);
});

test("contact normalization matches the existing UI", () => {
  assert.equal(normalizeEmail(" Example@EXAMPLE.TEST "), "example@example.test");
  assert.equal(normalizeMobile("9123456789"), "+919123456789");
  assert.equal(normalizeMobile("+919123456789"), "+919123456789");
  assert.equal(normalizeMobile("12345"), "");
});

function makeFixture() {
  const attempts = new Map();
  const state = { session: null, challenge: null, transactions: [], delivered: null, failDelivery: false };
  const pool = {
    async connect() {
      return {
        async query(sql) { state.transactions.push(sql); },
        release() {},
      };
    },
  };
  const repo = {
    async incrementLimit() { return true; },
    async getContactAttempts(db,key){return attempts.get(key)||0},
    async setContactAttempts(db,key,count){attempts.set(key,count)},
    async insertSession(db, session_id, token_hash) {
      state.session = { session_id, token_hash, expires_at: new Date(Date.now() + 7200000) };
      return state.session;
    },
    async findSession(db, tokenHash) {
      return state.session?.token_hash === tokenHash ? state.session : null;
    },
    async findChallenge() { return state.challenge; },
    async setDestination(db, id, channel, destination) {
      state.session[channel] = destination;
      state.session[channel + "_verified_at"] = null;
      state.session[channel + "_verification_mode"] = null;
    },
    async replaceChallenge(db, input) {
      state.challenge = {
        otp_id: input.challengeId, session_id: input.sessionId, channel: input.channel,
        destination: input.destination, otp_digest: input.digest, delivery_mode: input.deliveryMode,
        status: "PENDING", attempt_count: 0, elapsed_seconds: 0, expired: false,
      };
      return { expires_at: new Date(Date.now() + 300000) };
    },
    async markSent() { state.challenge.status = "SENT"; return true; },
    async markFailed() { state.challenge.status = "FAILED"; state.challenge.otp_digest = null; },
    async markExpired() { state.challenge.status = "EXPIRED"; state.challenge.otp_digest = null; },
    async recordWrongAttempt(db, id, attempts, locked) {
      state.challenge.attempt_count = attempts;
      if (locked) { state.challenge.status = "LOCKED"; state.challenge.otp_digest = null; }
    },
    async confirmChallenge(db, c) {
      c.status = "VERIFIED"; c.otp_digest = null;
      state.session[c.channel + "_verified_at"] = new Date();
      state.session[c.channel + "_verification_mode"] = c.delivery_mode;
      return true;
    },
  };
  const service = createOtpService({
    pool, secret, nodeEnv: "development", dailyEmailLimit: 100, repo,
    delivery: {
      getMode: () => "DEV",
      async send(challenge) {
        if (state.failDelivery) throw new Error("Simulated SMTP failure");
        state.delivered = challenge;
      },
    },
  });
  return { state, service };
}

test("test OTP is not returned in API payload and cannot be reused", async () => {
  const { state, service } = makeFixture();
  const { registrationToken: token } = await service.startSession("local");
  const response = await service.send({ token, channel: "mobile", destination: "+919123456789", ip: "local" });
  assert.equal(response.simulated, true);
  assert.equal(Object.hasOwn(response, "otp"), false);
  assert.equal(Object.hasOwn(response, "destination"), false);
  const input = { token, channel: "mobile", otp: state.delivered.otp, ip: "local" };
  const verified = await service.verify(input);
  assert.equal(verified.verified, true);
  assert.equal(verified.realContactVerified, false);
  assert.equal(state.challenge.otp_digest, null);
  await assert.rejects(service.verify(input), { code: "OTP_NOT_ACTIVE" });
});

test("cooldown and three failed attempts are enforced; wrong attempts commit", async () => {
  const { state, service } = makeFixture();
  const { registrationToken: token } = await service.startSession("local");
  const request = { token, channel: "email", destination: "user@example.test", ip: "local" };
  await service.send(request);
  await assert.rejects(service.send(request), { code: "OTP_COOLDOWN" });
  const wrong = state.delivered.otp === "000000" ? "000001" : "000000";
  for (let i = 1; i <= 3; i++) {
    await assert.rejects(service.verify({ token, channel: "email", otp: wrong, ip: "local" }),
      { code: i === 3 ? "OTP_LOCKED" : "INVALID_OTP" });
    assert.equal(state.challenge.attempt_count, i);
    assert.equal(state.transactions.at(-1), "COMMIT");
  }
  assert.equal(state.challenge.otp_digest, null);
  assert.equal(state.challenge.status, "LOCKED");
  state.challenge.elapsed_seconds=61;
  await assert.rejects(service.send(request),{code:"OTP_LOCKED"});
  await service.send({...request,destination:"different@example.test"});
  await assert.rejects(service.send(request),{code:"OTP_LOCKED"});
  const second=await service.startSession("local");
  await assert.rejects(service.send({...request,token:second.registrationToken}),{code:"OTP_LOCKED"});
});

test("provider failure cannot produce a usable code", async () => {
  const { state, service } = makeFixture();
  const { registrationToken: token } = await service.startSession("local");
  state.failDelivery = true;
  await assert.rejects(service.send({ token, channel: "email", destination: "user@example.test", ip: "local" }), { code: "OTP_DELIVERY_FAILED" });
  assert.equal(state.challenge.status, "FAILED");
  assert.equal(state.challenge.otp_digest, null);
});

test("password uses salted scrypt and validates correctly", async () => {
  const first = await hashPassword("example-strong-password");
  const second = await hashPassword("example-strong-password");
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("example-strong-password", first), true);
  assert.equal(await verifyPassword("wrong-password", first), false);
  assert.equal(await verifyPassword("anything", "corrupt"), false);
});


test("resending does not reset incorrect attempts",async()=>{
 const {state,service}=makeFixture();const {registrationToken:token}=await service.startSession("local");
 const send={token,channel:"mobile",destination:"+919123456789",ip:"local"};
 await service.send(send);
 const wrong=()=>state.delivered.otp==="000000"?"000001":"000000";
 await assert.rejects(service.verify({token,channel:"mobile",otp:wrong(),ip:"local"}),{code:"INVALID_OTP"});
 state.challenge.elapsed_seconds=61;await service.send(send);
 await assert.rejects(service.verify({token,channel:"mobile",otp:wrong(),ip:"local"}),{code:"INVALID_OTP"});
 await assert.rejects(service.verify({token,channel:"mobile",otp:wrong(),ip:"local"}),{code:"OTP_LOCKED"});
});
