import { AppError } from "../../utils/apiResponse.js";
import { normalizeEmail, normalizeMobile } from "../../utils/contact.js";
import { PROFILE_FIELDS } from "./biodata.fields.js";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MIN_PASSWORD_LENGTH = 8;
export const blank = (v) => v == null || (typeof v === "string" && !v.trim());
// The old optional number input could save its minimum (0.01) when
// clicked while blank. An adult profile cannot have that weight.
export const legacyMissingWeight = v => (typeof v === "number" || typeof v === "string") &&
  /^\d{1,4}(\.\d{1,2})?$/.test(String(v).trim()) && Number(v) === 0.01;
export const displayWeight = v => blank(v) || legacyMissingWeight(v) ||
  !Number.isFinite(Number(v)) || Number(v) <= 0 ? null : Number(v);
export const invalid = (field, message) => new AppError(
  field + ": " + message, 400, "BIODATA_VALIDATION_ERROR",
);

export function textValue(value, field, max, required = false, min = 1) {
  if (blank(value)) {
    if (required) throw invalid(field, "This field is required.");
    return null;
  }
  if (typeof value !== "string") throw invalid(field, "Enter text.");
  const result = value.trim();
  if (result.length < min || result.length > max || result.includes("\0")) {
    throw invalid(field, "Enter " + min + " to " + max + " characters.");
  }
  return result;
}

export function ageOn(value, today = new Date()) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) return null;
  // Indian calendar date, independent of the server timezone.
  const now = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(today);
  const part = (kind) => Number(now.find(p => p.type === kind).value);
  let age = part("year") - date.getUTCFullYear();
  if (part("month") < date.getUTCMonth() + 1 ||
     (part("month") === date.getUTCMonth() + 1 && part("day") < date.getUTCDate())) age--;
  return age;
}

export function validateBiodata(raw, photoCount, today = new Date()) {
  if (typeof raw !== "string") throw invalid("biodata", "Provide one JSON form field.");
  let v;
  try { v = JSON.parse(raw); } catch { throw invalid("biodata", "Invalid JSON."); }
  if (!v || typeof v !== "object" || Array.isArray(v)) throw invalid("biodata", "Expected an object.");

  const allowed = new Set(["email", "mobile", "password", "confirmPassword", "consent", "contactSharingConsent",
    "primaryPhotoIndex", "languages", "languagesOther"]);
  for (const fields of Object.values(PROFILE_FIELDS)) {
    for (const f of fields) {
      allowed.add(f.key);
      if (f.otherColumn) allowed.add(f.key + "Other");
    }
  }
  if (Object.keys(v).some(k => !allowed.has(k))) throw invalid("biodata", "Unsupported field supplied. Follow the documented API contract.");

  const email = normalizeEmail(v.email);
  const mobile = normalizeMobile(v.mobile);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid("email", "Enter a valid email.");
  if (!mobile) throw invalid("mobile", "Enter a valid Indian mobile number.");
  if (typeof v.password !== "string" || v.password.length < MIN_PASSWORD_LENGTH ||
      Buffer.byteLength(v.password, "utf8") > 128 || v.password.includes("\0") || !v.password.trim()) {
    throw invalid("password", "Use at least 8 characters, no more than 128 UTF-8 bytes.");
  }
  if (v.password !== v.confirmPassword) throw invalid("confirmPassword", "Passwords must match.");
  if (v.consent !== true) throw invalid("consent", "Accept the declaration and terms.");
  if (Object.hasOwn(v, "contactSharingConsent") && typeof v.contactSharingConsent !== "boolean") {
    throw invalid("contactSharingConsent", "Choose a valid contact-sharing consent option.");
  }
  if (!Number.isInteger(photoCount) || photoCount < 1 || photoCount > 3) throw invalid("photos", "Upload one to three photos.");
  const primary = v.primaryPhotoIndex === undefined ? 0 : v.primaryPhotoIndex;
  if (!Number.isInteger(primary) || primary < 0 || primary >= photoCount) throw invalid("primaryPhotoIndex", "Select an uploaded photo.");
  if (v.languages !== undefined && (!Array.isArray(v.languages) || v.languages.length > 30)) throw invalid("languages", "Select up to 30 languages.");

  const fields = {};
  for (const [table, specs] of Object.entries(PROFILE_FIELDS)) {
    fields[table] = {};
    for (const f of specs) {
      const val = v[f.key];
      if (f.kind === "masterList") {
        if(val != null && (!Array.isArray(val) || val.length > 30 || val.some(id => !Number.isSafeInteger(id) || id <= 0))) throw invalid(f.key,"Select up to 30 valid database options.");
        if(!blank(v[f.key+"Other"])) textValue(v[f.key+"Other"],f.key+"Other",150);
      } else if (f.kind === "master") {
        if (blank(val)) {
          if (f.required) throw invalid(f.key, "Select an option.");
        } else if (!(Number.isSafeInteger(val) && val > 0) &&
                   !(typeof val === "string" && val.trim().length <= 150 && !val.includes("\0"))) {
          throw invalid(f.key, "Select an active master ID or exact option label.");
        }
        if (f.otherColumn && !blank(v[f.key + "Other"])) textValue(v[f.key + "Other"], f.key + "Other", 150);
      } else if (f.kind === "text") {
        fields[table][f.column] = textValue(val, f.key, f.max, f.required, f.min);
      } else if (f.kind === "date") {
        const age = ageOn(val, today);
        if (age == null || age < 18 || age > 120) throw invalid(f.key, "Enter a valid date of birth for an adult aged 18 to 120.");
        fields[table][f.column] = val;
      } else if (f.kind === "time") {
        if (val === "unknown") fields[table][f.column] = null;
        else if (typeof val !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(val)) throw invalid(f.key, "Enter HH:mm or unknown.");
        else fields[table][f.column] = val;
      } else if (f.kind === "weight") {
        if (blank(val) || legacyMissingWeight(val)) fields[table][f.column] = null;
        else {
          if (!["string", "number"].includes(typeof val) ||
              !/^\d{1,4}(\.\d{1,2})?$/.test(String(val).trim()) || Number(val) <= 0 || Number(val) > 9999) {
            throw invalid(f.key, "Enter a positive weight with at most two decimal places.");
          }
          fields[table][f.column] = Number(val);
        }
      }
    }
  }
  return { values: v, fields, email, mobile, password: v.password, primaryPhotoIndex: primary, today,
    contactSharingConsent: v.contactSharingConsent === true };
}
