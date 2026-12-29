import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { validateBiodata, ageOn } from "../src/modules/biodata/biodata.validation.js";
import { resolveMasters } from "../src/modules/biodata/biodata.masters.js";
import { normalizePhoto, normalizePhotos } from "../src/modules/biodata/biodata.photos.js";
import { registerBiodata } from "../src/modules/biodata/biodata.service.js";
import { verifyPassword } from "../src/utils/password.js";
import sharp from "sharp";

const fixture = JSON.parse(readFileSync(new URL("../examples/biodata-registration.json", import.meta.url), "utf8"));
const input = (overrides = {}, count = 1) => validateBiodata(JSON.stringify({ ...fixture, ...overrides }), count);

function masterDb() {
  return { query: async (sql, args) => {
    const table = / FROM ([\w.]+) WHERE/.exec(sql)?.[1];
    const value = args[0];
    if (value === "invalid" || (table === "shared.districts" && args[1] !== 1)) return { rows: [] };
    const numeric = /^\d+$/.test(String(value)) ? Number(value) :
      /^(\d+) ft (\d+) in$/.test(value) ? Number(value.split(" ")[0]) * 12 + Number(value.split(" ")[2]) : null;
    return { rows: [{ id: value === "English" ? 2 : 1, code: value === "Employed" ? "EMPLOYED" : "X",
      numeric_value: numeric, requires_other: value === "Other" }] };
  }};
}

test("valid data and Indian mobile normalization", () => {
  const v = input();
  assert.equal(v.mobile, "+919000000000");
  assert.equal(v.fields.member_profiles.time_of_birth, null);
  assert.equal(v.primaryPhotoIndex, 0);
});
test("birth dates and adult age", () => {
  assert.equal(ageOn("2025-02-29"), null);
  assert.equal(ageOn("2008-12-30", new Date("2026-12-29T12:00:00Z")), 17);
  assert.equal(ageOn("2008-12-30", new Date("2026-12-29T19:00:00Z")), 18);
});
test("password, consent, counts, invalid index and injected status rejected", () => {
  for (const [v, count] of [
    [{ password: "short", confirmPassword: "short" }, 1],
    [{ confirmPassword: "mismatch" }, 1],
    [{ consent: false }, 1], [{}, 0], [{}, 4],
    [{ primaryPhotoIndex: 1 }, 1], [{ approvalStatus: "APPROVED" }, 1],
    [{ fullName: "A" }, 1], [{ dateOfBirth: "2020-01-01" }, 1],
    [{ weight: 0 }, 1], [{ nativeState: " " }, 1],
  ]) assert.throws(() => input(v, count), /:/);
});
test("DB-backed dropdown resolution and language links", async () => {
  const actual = await resolveMasters(masterDb(), input());
  assert.equal(actual.fields.member_profiles.caste_id, 1);
  assert.equal(actual.fields.member_profiles.weight_unit_id, null);
  assert.equal(actual.languages.length, 2);
});
test("reject inactive/unrecognized masters, missing Other, reversed ranges, mismatched parent and sibling counts", async () => {
  for (const v of [
    { caste: "invalid" }, { caste: "Other" }, { partnerAgeMin: "35" },
    { partnerHeightMin: "6 ft 0 in" }, { brothersCount: "0", marriedBrothersCount: "1" },
    { languages: ["Kannada", "Kannada"] }, { course: "Other" }, { occupation: "" },
    { partnerNativeDistrict: "Bengaluru Urban" },
  ]) await assert.rejects(resolveMasters(masterDb(), input(v)), /:/);
});
test("custom selected value required, stale custom value discarded", async () => {
  assert.equal((await resolveMasters(masterDb(), input({ caste: "Other", casteOther: "Custom" }))).fields.member_profiles.caste_other, "Custom");
  assert.equal((await resolveMasters(masterDb(), input({ casteOther: "Stale" }))).fields.member_profiles.caste_other, null);
});
test("real JPG and PNG processing; metadata not retained", async () => {
  for (const [format, ext] of [["jpeg", "jpg"], ["png", "png"]]) {
    const b = await sharp({ create: { width: 16, height: 16, channels: 3, background: "#ad854a" } })[format]()
      .withMetadata({ orientation: 6 }).toBuffer();
    const result = await normalizePhoto({ buffer: b, mimetype: "image/" + format, originalname: "photo." + ext });
    assert.equal(result.mime_type, "image/" + format);
    assert.equal(result.width, 16);
    assert.equal((await sharp(result.image_data).metadata()).exif, undefined);
  }
});
test("spoofed/invalid/oversize photos and upload counts rejected", async () => {
  await assert.rejects(normalizePhoto({ buffer: Buffer.from("not a photo"), mimetype: "image/jpeg", originalname: "x.jpg" }));
  await assert.rejects(normalizePhoto({ buffer: Buffer.from([0xff,0xd8,0xff,0]), mimetype: "image/jpeg", originalname: "x.jpeg" }));
  await assert.rejects(normalizePhoto({ buffer: Buffer.alloc(5*1024*1024+1), mimetype: "image/png", originalname: "x.png" }));
  await assert.rejects(normalizePhotos([]));
  await assert.rejects(normalizePhotos([{}, {}, {}, {}]));
});
function fakePool({ duplicate = false, failProof = false, failPhoto = false, real = false } = {}) {
  const statements = [];
  let hash;
  const client = {
    query: async (sql, args = []) => {
      statements.push(sql);
      if (sql.includes("FROM namma_devanga_matrimony.registration_sessions")) {
        return { rows: failProof ? [] : [{ session_id: "test-session", email: fixture.email, mobile: "+919000000000",
          email_verified_at: new Date(), mobile_verified_at: new Date(), email_verification_mode: real ? "SMTP" : "DEV", mobile_verification_mode: real ? "SMS" : "DEV" }] };
      }
      if (sql.includes(" WHERE is_active")) return masterDb().query(sql,args);
      if (sql.startsWith("INSERT INTO namma_devanga_matrimony.users")) {
        if (duplicate) throw Object.assign(new Error("secret DB detail"), { code: "23505", table: "users" });
        hash = args[2]; return { rows: [{ user_id: "1" }] };
      }
      if (sql.startsWith("INSERT INTO namma_devanga_matrimony.member_profiles")) return { rows: [{ profile_id: "1", matrimony_id: "NDM00000001", approval_status: "PENDING" }] };
      if (sql.startsWith("INSERT INTO namma_devanga_matrimony.member_profile_photos") && failPhoto) throw new Error("photo failure");
      return { rows: [], rowCount: 1 };
    },
    release() {},
  };
  return { connect: async () => client, statements, get hash() { return hash; } };
}
const photo = { mime_type: "image/png", image_data: Buffer.from("test"), width: 1, height: 1 };
const register = (pool, nodeEnv = "development") => registerBiodata({ pool, input: input(), photos: [photo], token: "a".repeat(43), nodeEnv });
test("registration uses one transaction, hashes password, saves photos then consumes proof", async () => {
  const pool = fakePool();
  const result = await register(pool);
  assert.equal(result.approvalStatus, "PENDING");
  assert.equal(result.matrimonyId, "NDM00000001");
  assert.equal(await verifyPassword(fixture.password, pool.hash), true);
  assert.equal(pool.statements[0], "BEGIN");
  assert.equal(pool.statements.at(-1), "COMMIT");
  assert.ok(pool.statements.findIndex(s => s.includes("INSERT INTO namma_devanga_matrimony.member_profile_photos")) <
    pool.statements.findIndex(s => s.includes("SET consumed_at")));
});
test("duplicate account, missing proof, photo failure and production DEV proof all roll back", async () => {
  for (const [options, env, code] of [
    [{duplicate:true}, "development", "ACCOUNT_ALREADY_EXISTS"],
    [{failProof:true}, "development", "CONTACT_VERIFICATION_REQUIRED"],
    [{failPhoto:true}, "development", undefined],
    [{}, "production", "REAL_VERIFICATION_REQUIRED"],
  ]) {
    const pool = fakePool(options);
    await assert.rejects(register(pool, env), err => err.code === code);
    assert.equal(pool.statements.at(-1), "ROLLBACK");
    assert.equal(pool.statements.some(s => s.includes("SET consumed_at")), false);
  }
});
