import { getAge } from "../biodata/biodataValidation.js";

const any = new Set(["", "any", "doesn't matter", "does not matter", "no preference"]);
const normalized = (value) => String(value ?? "").trim().toLowerCase();
const list = (value) => (Array.isArray(value) ? value : [value]).filter((item) => !any.has(normalized(item)));

export function displayValue(values, key, fallback = "Not provided") {
  const value = values[key];
  const other = values[`${key}Other`];
  if (Array.isArray(value)) {
    return value.map((item) => item === "Other" ? other || item : item).join(", ") || fallback;
  }
  if (value === "Other") return other || fallback;
  if (value === "unknown") return "Not known";
  return value === "" || value == null ? fallback : String(value);
}

export function getPrimaryPhoto(profile) {
  return profile.photos.find((photo) => photo.id === profile.primaryPhotoId) ?? profile.photos[0];
}

export function getProfileCompletion(profile) {
  const keys = ["profileFor", "fullName", "dateOfBirth", "timeOfBirth", "placeOfBirth",
    "gender", "caste", "maritalStatus", "height", "physicalStatus", "motherTongue",
    "nativeState", "nativeDistrict", "currentCity", "mobile", "email", "aboutMe",
    "education", "employmentStatus"];
  const filled = keys.filter((key) => displayValue(profile.values, key, "").trim()).length;
  return Math.round((filled + Number(profile.photos.length > 0)) / (keys.length + 1) * 100);
}

function heightInches(value) {
  const text = normalized(value);
  const feet = text.match(/^(\d+)\s*(?:ft|')\s*(\d+)\s*(?:in|")?$/);
  if (feet) return Number(feet[1]) * 12 + Number(feet[2]);
  const cm = text.match(/^(\d+(?:\.\d+)?)\s*cm$/);
  return cm ? Number(cm[1]) / 2.54 : null;
}

function preferredValues(values, keys) {
  for (const key of keys) {
    const entries = list(values[key]);
    if (entries.length > 0) {
      return entries.map((item) => item === "Other" ? values[`${key}Other`] || "Other" : item);
    }
  }
  return [];
}

function allowed(values, keys, candidateValue) {
  const choices = preferredValues(values, keys);
  return !choices.length || choices.some((item) => normalized(item) === normalized(candidateValue));
}

// Frontend example matcher. Blank preferences mean Any.
// Uses saved profile preference fields, not hard-coded search filters.
export function matchesPreferences(preferences, candidate) {
  const c = candidate.values;
  const gender = preferences.gender;
  if (gender === "Male (Groom)" && c.gender !== "Female (Bride)") return false;
  if (gender === "Female (Bride)" && c.gender !== "Male (Groom)") return false;

  const age = getAge(c.dateOfBirth);
  for (const [key, tooFar] of [
    ["partnerAgeMin", (limit) => age < limit],
    ["partnerAgeMax", (limit) => age > limit],
  ]) {
    const bound = preferences[key];
    if (bound !== "" && bound != null && Number.isFinite(Number(bound)) && (age == null || tooFar(Number(bound)))) return false;
  }

  const height = heightInches(displayValue(c, "height", ""));
  const minimum = heightInches(preferredValues(preferences, ["partnerHeightMin", "partnerMinHeight"])[0]);
  const maximum = heightInches(preferredValues(preferences, ["partnerHeightMax", "partnerMaxHeight"])[0]);
  if (minimum != null && (height == null || height < minimum)) return false;
  if (maximum != null && (height == null || height > maximum)) return false;

  const mappings = [
    [["partnerMaritalStatus", "partnerMaritalStatuses"], "maritalStatus"],
    [["partnerCaste", "partnerCastes"], "caste"],
    [["partnerSubCommunity", "partnerSubCaste"], "subCommunity"],
    [["partnerMotherTongue", "partnerMotherTongues"], "motherTongue"],
    [["partnerPhysicalStatus"], "physicalStatus"],
    [["partnerEatingHabits"], "eatingHabits"],
    [["partnerSmokingHabits"], "smokingHabits"],
    [["partnerDrinkingHabits"], "drinkingHabits"],
    [["partnerNakshatra", "partnerNakshatras", "partnerStar"], "nakshatra"],
    [["partnerRashi"], "rashi"],
    [["partnerKujaDosham"], "kujaDosham"],
    [["partnerEducation", "partnerQualifications", "partnerQualification", "partnerPreferredQualifications"], "education"],
    [["partnerCourse", "partnerCourses"], "course"],
    [["partnerEmploymentStatus", "partnerEmployment"], "employmentStatus"],
    [["partnerEmploymentSector", "partnerEmploymentSectors", "partnerEmployedIn"], "employmentSector"],
    [["partnerOccupation"], "occupation"],
    [["partnerAnnualIncome", "partnerIncome"], "annualIncome"],
    [["partnerState", "partnerPreferredState", "partnerNativeState"], "nativeState"],
    [["partnerDistrict", "partnerPreferredDistrict", "partnerNativeDistrict"], "nativeDistrict"],
    [["partnerCity", "partnerLocation"], "currentCity"],
    [["partnerCitizenship"], "citizenship"],
  ];
  return mappings.every(([keys, field]) => allowed(preferences, keys, displayValue(c, field, "")));
}
