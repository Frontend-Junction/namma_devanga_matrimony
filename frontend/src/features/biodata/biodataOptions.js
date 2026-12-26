// =====================================
// Biodata form steps
// =====================================

export const STEPS = [
  { title: "Personal", heading: "Personal details" },
  { title: "Education", heading: "Education & career" },
  { title: "Family", heading: "Family details" },
  { title: "Partner", heading: "Partner preferences" },
  { title: "Photo & submit",  heading: "Photo, password & submit"}
];

// =====================================
// Common master data
// =====================================

export const LANGUAGES = [
  "Assamese",
  "Bengali",
  "English",
  "Gujarati",
  "Hindi",
  "Kannada",
  "Kashmiri",
  "Konkani",
  "Malayalam",
  "Marathi",
  "Nepali",
  "Odia",
  "Punjabi",
  "Sanskrit",
  "Sindhi",
  "Tamil",
  "Telugu",
  "Tulu",
  "Urdu",
  "Other",
];

export const AGE_OPTIONS = Array.from({ length: 103 }, (_, index) =>
  String(index + 18),
);

export const HEIGHTS = Array.from({ length: 37 }, (_, index) => {
  const inches = index + 48;

  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
});

export const CASTES = ["Devanga", "Nekara", "Other"];

export const MARITAL_STATUSES = [
  "Never married / Unmarried",
  "Widowed",
  "Divorced",
  "Separated",
  "Other",
];

export const PHYSICAL_STATUSES = [
  "No disability",
  "Person with disability",
  "Prefer not to disclose",
];

// =====================================
// Horoscope master data
// =====================================

export const RASHIS = [
  "Mesha (Aries)",
  "Vrishabha (Taurus)",
  "Mithuna (Gemini)",
  "Karka (Cancer)",
  "Simha (Leo)",
  "Kanya (Virgo)",
  "Tula (Libra)",
  "Vrischika (Scorpio)",
  "Dhanu (Sagittarius)",
  "Makara (Capricorn)",
  "Kumbha (Aquarius)",
  "Meena (Pisces)",
  "Not known",
];

export const NAKSHATRAS = [
  "Ashwini",
  "Bharani",
  "Krittika",
  "Rohini",
  "Mrigashira",
  "Ardra",
  "Punarvasu",
  "Pushya",
  "Ashlesha",
  "Magha",
  "Purva Phalguni",
  "Uttara Phalguni",
  "Hasta",
  "Chitra",
  "Swati",
  "Vishakha",
  "Anuradha",
  "Jyeshtha",
  "Mula",
  "Purva Ashadha",
  "Uttara Ashadha",
  "Shravana",
  "Dhanishta",
  "Shatabhisha",
  "Purva Bhadrapada",
  "Uttara Bhadrapada",
  "Revati",
  "Not known",
];

export const KUJA_DOSHAM_OPTIONS = ["Yes", "No", "Not known"];

// =====================================
// Lifestyle master data
// =====================================

export const EATING_HABITS = [
  "Vegetarian",
  "Non-vegetarian",
  "Eggetarian",
  "Vegan",
];

export const SMOKING_HABITS = [
  "Non-smoker",
  "Light / Social smoker",
  "Regular smoker",
];

export const DRINKING_HABITS = [
  "Non-drinker",
  "Light / Social drinker",
  "Regular drinker",
];

// =====================================
// Education master data
// =====================================

export const EDUCATION_COURSES = {
  "School education": ["Below Class 10", "Class 10 / SSLC / SSC"],

  "PUC / Higher secondary": [
    "Science",
    "Commerce",
    "Arts",
    "Vocational Education",
  ],

  "ITI / Diploma": [
    "ITI - Electrician",
    "ITI - Fitter",
    "ITI - Welder",
    "ITI - Mechanic",
    "Diploma in Computer Science",
    "Diploma in Mechanical Engineering",
    "Diploma in Civil Engineering",
    "Diploma in Electrical Engineering",
    "Diploma in Electronics Engineering",
    "Diploma in Pharmacy",
    "Diploma in Nursing",
    "Diploma in Textile Technology",
  ],

  "Bachelor's degree": [
    "B.E. / B.Tech - Computer Science",
    "B.E. / B.Tech - Information Technology",
    "B.E. / B.Tech - Electronics & Communication",
    "B.E. / B.Tech - Electrical Engineering",
    "B.E. / B.Tech - Mechanical Engineering",
    "B.E. / B.Tech - Civil Engineering",
    "B.E. / B.Tech - Textile Technology",
    "B.E. / B.Tech - Other Engineering",
    "BCA",
    "B.Com",
    "B.Sc",
    "BBA",
    "BA",
    "B.Ed",
    "B.Arch",
    "B.Pharm",
    "B.Sc Nursing",
    "MBBS",
    "BDS",
    "BAMS",
    "BHMS",
    "LLB",
    "BHM",
    "B.Sc Agriculture",
  ],

  "Master's degree": [
    "M.E. / M.Tech",
    "MBA",
    "MCA",
    "M.Com",
    "M.Sc",
    "MA",
    "M.Ed",
    "M.Pharm",
    "M.Sc Nursing",
    "MD",
    "MS",
    "MDS",
    "LLM",
    "MSW",
    "M.Arch",
  ],

  Doctorate: ["Ph.D.", "D.Sc.", "Doctor of Business Administration"],

  "Professional qualification": [
    "CA - Chartered Accountant",
    "CS - Company Secretary",
    "CMA - Cost and Management Accountant",
    "CFA - Chartered Financial Analyst",
    "ACCA",
    "CPA",
  ],

  Other: [],
};

// Reusable qualification dropdown options

export const QUALIFICATION_OPTIONS = [
  ...new Set([...Object.keys(EDUCATION_COURSES), "Other"]),
];

// Reusable partner course options
// Supports multiple selected qualifications

export function getPartnerCourseOptions(qualifications = []) {
  const selectedQualifications =
    qualifications.length > 0 ? qualifications : Object.keys(EDUCATION_COURSES);

  const courses = selectedQualifications.flatMap(
    (qualification) => EDUCATION_COURSES[qualification] ?? [],
  );

  return [...new Set(courses)]
    .filter((course) => course !== "Other")
    .sort((a, b) => a.localeCompare(b));
}

// =====================================
// Employment and income master data
// =====================================

export const EMPLOYMENT = [
  "Employed",
  "Self-employed / Business",
  "Student",
  "Not currently employed",
  "Other",
  "Prefer not to disclose",
];

export const EMPLOYMENT_SECTORS = [
  "Private sector",
  "Government sector",
  "Public sector",
  "Defence services",
  "Self-employed / Business",
  "Freelancer / Consultant",
  "Not currently employed",
  "Student",
  "Other",
];

export const ANNUAL_INCOME_RANGES = [
  "Below ₹3 lakh",
  "₹3–5 lakh",
  "₹5–10 lakh",
  "₹10–20 lakh",
  "₹20–50 lakh",
  "Above ₹50 lakh",
];

// =====================================
// Family master data
// =====================================

export const FAMILY_TYPES = [
  "Nuclear",
  "Joint",
  "Extended",
  "Prefer not to disclose",
  "Other",
];

export const SIBLING_COUNTS = [
  ...Array.from({ length: 11 }, (_, index) => String(index)),
  "Other",
];

// =====================================
// Citizenship master data
// =====================================

export const COUNTRIES = [
  "India",
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "New Zealand",
  "Germany",
  "France",
  "Singapore",
  "Malaysia",
  "United Arab Emirates",
  "Saudi Arabia",
  "Qatar",
  "Kuwait",
  "Oman",
  "Bahrain",
  "Japan",
  "Ireland",
  "Netherlands",
  "Other",
];

// =====================================
// Biodata initial form values
// =====================================

export const INITIAL_VALUES = {
  // ===================================
  // Step 1 - Personal details
  // ===================================

  profileFor: "",
  profileForOther: "",

  fullName: "",
  dateOfBirth: "",
  timeOfBirth: "",
  placeOfBirth: "",

  gender: "",

  caste: "",
  casteOther: "",

  subCommunity: "",

  maritalStatus: "",
  maritalStatusOther: "",

  height: "",
  heightOther: "",

  weight: "",
  weightUnit: "kg",
  weightUnitOther: "",

  physicalStatus: "",

  motherTongue: "",
  motherTongueOther: "",

  languages: [],
  languagesOther: "",

  gotra: "",

  nakshatra: "",
  nakshatraOther: "",

  rashi: "",
  rashiOther: "",

  kujaDosham: "",
  kuladevaru: "",

  eatingHabits: "",
  smokingHabits: "",
  drinkingHabits: "",

  nativeState: "",
  nativeStateOther: "",

  nativeDistrict: "",
  nativeDistrictOther: "",

  currentCity: "",
  mobile: "",
  email: "",
  aboutMe: "",

  // ===================================
  // Step 2 - Education and career
  // ===================================

  education: "",
  educationOther: "",

  course: "",
  courseOther: "",

  institution: "",

  employmentStatus: "",
  employmentStatusOther: "",

  occupation: "",
  employer: "",
  workLocation: "",

  annualIncome: "",
  annualIncomeOther: "",

  // ===================================
  // Step 3 - Family details
  // ===================================

  fatherName: "",
  fatherOccupation: "",
  fatherBedagu: "",

  motherName: "",
  motherOccupation: "",
  motherBedagu: "",

  familyType: "",
  familyTypeOther: "",

  familyLocation: "",

  brothersCount: "0",
  brothersCountOther: "",

  sistersCount: "0",
  sistersCountOther: "",

  marriedBrothersCount: "0",
  marriedSistersCount: "0",

  familyAbout: "",

  // ===================================
  // Step 4 - Partner preferences
  // ===================================

  // Basic preferences

  partnerMaritalStatus: "",
  partnerMaritalStatusOther: "",

  partnerAgeMin: "",
  partnerAgeMax: "",

  partnerHeightMin: "",
  partnerHeightMinOther: "",

  partnerHeightMax: "",
  partnerHeightMaxOther: "",

  partnerMotherTongue: "",
  partnerMotherTongueOther: "",

  partnerPhysicalStatus: "",
  partnerPhysicalStatusOther: "",

  partnerCaste: "",
  partnerCasteOther: "",

  partnerSubCommunity: "",

  // Lifestyle preferences

  partnerEatingHabits: "",
  partnerEatingHabitsOther: "",

  partnerDrinkingHabits: "",
  partnerDrinkingHabitsOther: "",

  partnerSmokingHabits: "",
  partnerSmokingHabitsOther: "",

  // Horoscope preferences

  partnerNakshatra: "",
  partnerNakshatraOther: "",

  partnerKujaDosham: "",
  partnerKujaDoshamOther: "",

  // Education and career preferences

  partnerQualifications: [],
  partnerQualificationsOther: "",

  partnerCourses: [],
  partnerCoursesOther: "",

  partnerEducation: "",

  partnerEmploymentStatus: "",
  partnerEmploymentStatusOther: "",

  partnerEmployedIn: "",
  partnerEmployedInOther: "",

  partnerOccupation: "",

  partnerAnnualIncome: "",
  partnerAnnualIncomeOther: "",

  // Location preferences

  partnerState: "",
  partnerStateOther: "",

  partnerDistrict: "",
  partnerDistrictOther: "",

  partnerLocation: "",

  partnerCitizenship: "",
  partnerCitizenshipOther: "",

  // Partner expectations

  partnerExpectations: "",

  // ===================================
  // Step 5 - Photo and submission
  // ===================================

  consent: false,
};
