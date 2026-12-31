// Database identifiers only. No dropdown values are defined in JavaScript.
// Only these server-owned identifiers may be used to assemble SQL.
export const MASTER_GROUPS = Object.freeze({
  profileCreators: { table: "shared.profile_created_by" },
  genders: { table: "shared.genders" },
  castes: { table: "namma_devanga_matrimony.castes" },
  maritalStatuses: { table: "shared.marital_statuses" },
  physicalStatuses: { table: "shared.physical_statuses" },
  languages: { table: "shared.languages" },
  rashis: { table: "shared.rashis" },
  nakshatras: { table: "shared.nakshatras" },
  kujaDoshamOptions: { table: "shared.kuja_dosham_options" },
  eatingHabits: { table: "shared.eating_habits" },
  smokingHabits: { table: "shared.smoking_habits" },
  drinkingHabits: { table: "shared.drinking_habits" },
  weightUnits: { table: "shared.weight_units" },
  employmentStatuses: { table: "shared.employment_statuses" },
  employmentSectors: { table: "shared.employment_sectors" },
  occupations: { table: "shared.occupations", occupation: true },
  incomeRanges: { table: "shared.income_ranges" },
  familyTypes: { table: "shared.family_types" },
  ageOptions: { table: "shared.age_options", numeric: true },
  heightOptions: { table: "shared.height_options", numeric: true },
  siblingCounts: { table: "shared.sibling_counts", numeric: true },
  marriedSiblingCounts: { table: "shared.married_sibling_counts", numeric: true },
  qualifications: { table: "shared.qualifications", qualification: true },
  citizenships: { table: "shared.citizenships" },
  states: { table: "shared.states", kind: true },
});

export const MASTER_GROUP_KEYS = Object.freeze(Object.keys(MASTER_GROUPS));
