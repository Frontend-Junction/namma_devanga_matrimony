import { getAge } from "../../biodata/biodataValidation.js";
import {
  INITIAL_CRITERIA, freshCriteria, OTHER, AGE_SEARCH_OPTIONS, HEIGHT_SEARCH_OPTIONS,
  BASIC_SELECTS, CAREER_SELECTS, STATE_OPTIONS, courseOptionsFor, districtOptionsFor,
} from "./searchOptions.js";

export const normalizeText = (value) => String(value ?? "").trim().toLowerCase();

export function toHeightInches(value) {
  const text = normalizeText(value);
  const feet = text.match(/^(\d+)\s*(?:ft|')\s*(\d+)\s*(?:in|")?$/);
  if (feet && Number(feet[2]) < 12) return Number(feet[1]) * 12 + Number(feet[2]);
  const cm = text.match(/^(\d+(?:\.\d+)?)\s*cm$/);
  if (cm) return Number(cm[1]) / 2.54;
  return null;
}

const maxAgeChoices = (min) => AGE_SEARCH_OPTIONS.filter((value) => !min || Number(value) >= Number(min));
const maxHeightChoices = (min) => HEIGHT_SEARCH_OPTIONS.filter((value) => !min || toHeightInches(value) >= toHeightInches(min));
export { maxAgeChoices, maxHeightChoices };

const otherKeys = [...BASIC_SELECTS, ...CAREER_SELECTS, { name: "course" }, { name: "nativeState" }, { name: "nativeDistrict" }]
  .filter((field) => field.customOther !== false)
  .map((field) => field.name);

export function sanitizeCriteria(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const next = freshCriteria();
  const valid = (name, options) => {
    if (typeof source[name] === "string" && options.includes(source[name])) next[name] = source[name];
  };

  valid("ageMin", AGE_SEARCH_OPTIONS);
  valid("ageMax", maxAgeChoices(next.ageMin));
  valid("heightMin", HEIGHT_SEARCH_OPTIONS);
  valid("heightMax", maxHeightChoices(next.heightMin));
  for (const { name, options } of [...BASIC_SELECTS, ...CAREER_SELECTS]) valid(name, options);
  valid("course", courseOptionsFor(next.education));
  valid("nativeState", STATE_OPTIONS);
  valid("nativeDistrict", districtOptionsFor(next.nativeState));
  if (typeof source.subCommunity === "string") next.subCommunity = source.subCommunity.slice(0, 100);

  for (const key of otherKeys) {
    const custom = `${key}Other`;
    if (next[key] === OTHER && typeof source[custom] === "string") next[custom] = source[custom].slice(0, 100);
  }
  return next;
}

export function changeCriterion(criteria, name, value) {
  if (!Object.hasOwn(INITIAL_CRITERIA, name) || typeof value !== "string") return criteria;
  const next = { ...criteria, [name]: value };
  if (name === "nativeState" && value !== criteria.nativeState) {
    next.nativeDistrict = "";
    next.nativeDistrictOther = "";
  }
  if (name === "education" && value !== criteria.education) {
    next.course = "";
    next.courseOther = "";
  }
  // sanitizeCriteria also clears invalid maximum values and stale Other text.
  return sanitizeCriteria(next);
}

function selectMatches(criteria, candidate, field) {
  const selected = criteria[field];
  if (!selected) return true;
  const actual = candidate[field];
  const custom = criteria[`${field}Other`];
  if (selected === OTHER) {
    if (!normalizeText(custom)) return normalizeText(actual) === "other";
    return normalizeText(actual === OTHER ? candidate[`${field}Other`] : actual) === normalizeText(custom);
  }
  return normalizeText(actual === OTHER ? candidate[`${field}Other`] : actual) === normalizeText(selected);
}

const selectedFields = [
  "profileFor", "gender", "caste", "maritalStatus", "motherTongue", "nakshatra",
  "education", "course", "employmentStatus", "annualIncome", "nativeState", "nativeDistrict",
];

export function isSearchableProfile(profile, ownId) {
  return Boolean(profile?.values && profile.id !== ownId && normalizeText(profile.approvalStatus) === "approved");
}

export function filterProfiles(profiles, input, ownId, today = new Date()) {
  const criteria = sanitizeCriteria(input);
  return profiles.filter((profile) => {
    if (!isSearchableProfile(profile, ownId)) return false;
    const values = profile.values;
    const age = getAge(values.dateOfBirth, today);
    if (criteria.ageMin && (age == null || age < Number(criteria.ageMin))) return false;
    if (criteria.ageMax && (age == null || age > Number(criteria.ageMax))) return false;

    const height = toHeightInches(values.height === OTHER ? values.heightOther : values.height);
    if (criteria.heightMin && (height == null || height < toHeightInches(criteria.heightMin))) return false;
    if (criteria.heightMax && (height == null || height > toHeightInches(criteria.heightMax))) return false;

    if (normalizeText(criteria.subCommunity) && !normalizeText(values.subCommunity).includes(normalizeText(criteria.subCommunity))) return false;
    return selectedFields.every((field) => selectMatches(criteria, values, field));
  });
}

export function getMatrimonyId(profile) {
  if (profile.profileId) return String(profile.profileId).toUpperCase();
  const demoNumber = String(profile.id).match(/^demo-(\d+)$/i);
  return demoNumber ? `NDM${demoNumber[1].padStart(6, "0")}` : String(profile.id).toUpperCase();
}

export function findProfileById(profiles, profileId, ownId) {
  const query = normalizeText(profileId);
  if (!query) return null;
  return profiles.find((profile) => {
    return isSearchableProfile(profile, ownId) &&
      (normalizeText(getMatrimonyId(profile)) === query || normalizeText(profile.id) === query);
  }) ?? null;
}
