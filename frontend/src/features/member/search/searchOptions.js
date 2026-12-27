import {
  AGE_OPTIONS, HEIGHTS, CASTES, MARITAL_STATUSES, LANGUAGES,
  NAKSHATRAS, EDUCATION_COURSES, EMPLOYMENT, ANNUAL_INCOME_RANGES,
} from "../../biodata/biodataOptions.js";
import { INDIA_STATES, getDistrictOptions } from "../../biodata/indiaDistricts.js";

// Reuse the existing biodata master values. Profile creators and gender
// are still local constants in the current PersonalDetails component.
export const OTHER = "Other";
export const withOther = (options) => [...new Set([...options.filter((item) => item !== OTHER), OTHER])];
export const PROFILE_CREATORS = ["Self", "Parent", "Brother", "Sister", "Relative", "Guardian", "Friend"];
export const GENDERS = ["Female (Bride)", "Male (Groom)", OTHER];
export const AGE_SEARCH_OPTIONS = AGE_OPTIONS.filter((item) => /^\d+$/.test(String(item)) && Number(item) >= 18 && Number(item) <= 120).map(String);
export const HEIGHT_SEARCH_OPTIONS = HEIGHTS.filter((item) => item !== OTHER);
export const QUALIFICATIONS = withOther(Object.keys(EDUCATION_COURSES));

export const BASIC_SELECTS = [
  { name: "profileFor", label: "Profile created by", options: withOther(PROFILE_CREATORS) },
  { name: "gender", label: "Gender", options: GENDERS, customOther: false },
  { name: "caste", label: "Caste", options: withOther(CASTES) },
  { name: "maritalStatus", label: "Marital status", options: withOther(MARITAL_STATUSES) },
  { name: "motherTongue", label: "Mother tongue", options: withOther(LANGUAGES) },
  { name: "nakshatra", label: "Star / Nakshatra", options: withOther(NAKSHATRAS) },
];
export const CAREER_SELECTS = [
  { name: "education", label: "Highest qualification", options: QUALIFICATIONS },
  { name: "employmentStatus", label: "Employment status", options: withOther(EMPLOYMENT) },
  { name: "annualIncome", label: "Annual income range", options: withOther(ANNUAL_INCOME_RANGES) },
];
export const STATE_OPTIONS = withOther(INDIA_STATES);
export const courseOptionsFor = (qualification) => qualification ? withOther(EDUCATION_COURSES[qualification] ?? []) : [];
export const districtOptionsFor = (state) => state ? withOther(getDistrictOptions(state)) : [];

export const INITIAL_CRITERIA = {
  ageMin: "", ageMax: "", heightMin: "", heightMax: "",
  profileFor: "", profileForOther: "", gender: "", caste: "", casteOther: "",
  subCommunity: "", maritalStatus: "", maritalStatusOther: "",
  motherTongue: "", motherTongueOther: "", nakshatra: "", nakshatraOther: "",
  education: "", educationOther: "", course: "", courseOther: "",
  employmentStatus: "", employmentStatusOther: "", annualIncome: "", annualIncomeOther: "",
  nativeState: "", nativeStateOther: "", nativeDistrict: "", nativeDistrictOther: "",
};

export const freshCriteria = () => ({ ...INITIAL_CRITERIA });
