import { PROFILE_FIELDS } from "./biodata.fields.js";

const schema = "namma_devanga_matrimony";
const tables = Object.keys(PROFILE_FIELDS);

// Table and column names originate solely from server mappings. Values are parameterized.
async function insert(db, table, values, returning = "") {
  const columns = Object.keys(values);
  const placeholders = columns.map((_, i) => "$" + (i + 1));
  return db.query(
    `INSERT INTO ${schema}.${table} (${columns.join(", ")}) VALUES (${placeholders.join(", ")}) ${returning}`,
    Object.values(values),
  );
}

export async function insertBiodata(db, userId, resolved, photos, primaryPhotoIndex, contactSharingConsent = false) {
  const { rows: [profile] } = await insert(db, "member_profiles", {
    user_id: userId, ...resolved.fields.member_profiles,
    ...(contactSharingConsent === true ? {
      contact_sharing_enabled: true,
      contact_sharing_updated_at: new Date(),
    } : {}),
  }, "RETURNING profile_id, matrimony_id, approval_status, created_at");
  for (const table of tables.filter(t => t !== "member_profiles")) {
    await insert(db, table, { profile_id: profile.profile_id, ...resolved.fields[table] });
  }
  for (const language of resolved.languages) {
    await insert(db, "member_profile_languages", { profile_id: profile.profile_id, ...language });
  }
  for (const [i, photo] of photos.entries()) {
    await insert(db, "member_profile_photos", {
      profile_id: profile.profile_id, position: i + 1,
      is_primary: i === primaryPhotoIndex, ...photo,
    });
  }
  return profile;
}
