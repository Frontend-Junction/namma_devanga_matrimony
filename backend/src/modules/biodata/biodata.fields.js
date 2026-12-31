// Server-owned schema mapping.
export const PROFILE_FIELDS = {
  "member_profiles": [
    {
      "key": "profileFor",
      "kind": "master",
      "group": "profileCreators",
      "required": true,
      "other": true,
      "column": "profile_for_id",
      "otherColumn": "profile_for_other"
    },
    {
      "key": "fullName",
      "kind": "text",
      "max": 100,
      "required": true,
      "min": 2,
      "column": "full_name"
    },
    {
      "key": "dateOfBirth",
      "kind": "date",
      "required": true,
      "column": "date_of_birth"
    },
    {
      "key": "timeOfBirth",
      "kind": "time",
      "required": true,
      "column": "time_of_birth"
    },
    {
      "key": "placeOfBirth",
      "kind": "text",
      "max": 150,
      "required": true,
      "min": 1,
      "column": "place_of_birth"
    },
    {
      "key": "gender",
      "kind": "master",
      "group": "genders",
      "required": true,
      "other": false,
      "column": "gender_id"
    },
    {
      "key": "caste",
      "kind": "master",
      "group": "castes",
      "required": true,
      "other": true,
      "column": "caste_id",
      "otherColumn": "caste_other"
    },
    {
      "key": "subCommunity",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "sub_community"
    },
    {
      "key": "maritalStatus",
      "kind": "master",
      "group": "maritalStatuses",
      "required": true,
      "other": true,
      "column": "marital_status_id",
      "otherColumn": "marital_status_other"
    },
    {
      "key": "height",
      "kind": "master",
      "group": "heightOptions",
      "required": true,
      "other": true,
      "column": "height_id",
      "otherColumn": "height_other"
    },
    {
      "key": "weight",
      "kind": "weight",
      "required": false,
      "column": "weight"
    },
    {
      "key": "weightUnit",
      "kind": "master",
      "group": "weightUnits",
      "required": false,
      "other": true,
      "column": "weight_unit_id",
      "otherColumn": "weight_unit_other"
    },
    {
      "key": "physicalStatus",
      "kind": "master",
      "group": "physicalStatuses",
      "required": true,
      "other": false,
      "column": "physical_status_id"
    },
    {
      "key": "motherTongue",
      "kind": "master",
      "group": "languages",
      "required": true,
      "other": true,
      "column": "mother_tongue_id",
      "otherColumn": "mother_tongue_other"
    },
    {
      "key": "gotra",
      "kind": "text",
      "max": 120,
      "required": false,
      "min": 1,
      "column": "gotra"
    },
    {
      "key": "nakshatra",
      "kind": "master",
      "group": "nakshatras",
      "required": false,
      "other": true,
      "column": "nakshatra_id",
      "otherColumn": "nakshatra_other"
    },
    {
      "key": "rashi",
      "kind": "master",
      "group": "rashis",
      "required": true,
      "other": true,
      "column": "rashi_id",
      "otherColumn": "rashi_other"
    },
    {
      "key": "kujaDosham",
      "kind": "master",
      "group": "kujaDoshamOptions",
      "required": false,
      "other": false,
      "column": "kuja_dosham_id"
    },
    {
      "key": "bedagu",
      "kind": "text",
      "max": 120,
      "required": false,
      "min": 1,
      "column": "bedagu"
    },
    {
      "key": "kuladevaru",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "kuladevaru"
    },
    {
      "key": "eatingHabits",
      "kind": "master",
      "group": "eatingHabits",
      "required": true,
      "other": false,
      "column": "eating_habits_id"
    },
    {
      "key": "smokingHabits",
      "kind": "master",
      "group": "smokingHabits",
      "required": true,
      "other": false,
      "column": "smoking_habits_id"
    },
    {
      "key": "drinkingHabits",
      "kind": "master",
      "group": "drinkingHabits",
      "required": true,
      "other": false,
      "column": "drinking_habits_id"
    },
    {
      "key": "nativeState",
      "kind": "master",
      "group": "states",
      "required": true,
      "other": true,
      "column": "native_state_id",
      "otherColumn": "native_state_other"
    },
    {
      "key": "nativeDistrict",
      "kind": "master",
      "group": "districts",
      "required": true,
      "other": true,
      "parent": "nativeState",
      "column": "native_district_id",
      "otherColumn": "native_district_other"
    },
    {
      "key": "currentCity",
      "kind": "text",
      "max": 150,
      "required": true,
      "min": 1,
      "column": "current_city"
    },
    {
      "key": "aboutMe",
      "kind": "text",
      "max": 2000,
      "required": true,
      "min": 50,
      "column": "about_me"
    },
    {
      "key": "alternateContactNumber",
      "kind": "text",
      "column": "alternate_contact_number",
      "required": false,
      "max": 150,
      "min": 1
    }
  ],
  "member_education": [
    {
      "key": "education",
      "kind": "master",
      "group": "qualifications",
      "required": true,
      "other": true,
      "column": "education_id",
      "otherColumn": "education_other"
    },
    {
      "key": "course",
      "kind": "master",
      "group": "courses",
      "required": true,
      "other": true,
      "parent": "education",
      "column": "course_id",
      "otherColumn": "course_other"
    },
    {
      "key": "institution",
      "kind": "text",
      "max": 180,
      "required": false,
      "min": 1,
      "column": "institution"
    },
    {
      "key": "employmentStatus",
      "kind": "master",
      "group": "employmentStatuses",
      "required": true,
      "other": true,
      "column": "employment_status_id",
      "otherColumn": "employment_status_other"
    },
    {
      "key": "employmentSector",
      "kind": "master",
      "group": "employmentSectors",
      "required": true,
      "other": true,
      "column": "employment_sector_id",
      "otherColumn": "employment_sector_other"
    },
    { "key": "educationDetail", "kind": "text", "max": 180, "required": false, "min": 1, "column": "education_detail" },
    { "key": "occupationDetail", "kind": "text", "max": 150, "required": false, "min": 1, "column": "occupation_detail" },
    { "key": "occupationId", "kind": "master", "group": "occupations", "required": false, "other": true, "column": "occupation_id", "otherColumn": "occupation_other" },
    {
      "key": "occupation",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "occupation"
    },
    {
      "key": "employer",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "employer"
    },
    {
      "key": "workLocation",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "work_location"
    },
    {
      "key": "annualIncome",
      "kind": "master",
      "group": "incomeRanges",
      "required": true,
      "other": true,
      "column": "annual_income_id",
      "otherColumn": "annual_income_other"
    },
    {
      "key": "citizenship",
      "kind": "text",
      "max": 100,
      "required": false,
      "min": 1,
      "column": "citizenship"
    },
    {
      "key": "citizenshipId",
      "kind": "master",
      "column": "citizenship_id",
      "required": false,
      "group": "citizenships",
      "other": true,
      "otherColumn": "citizenship_other"
    }
  ],
  "member_family": [
    {
      "key": "fatherName",
      "kind": "text",
      "max": 100,
      "required": false,
      "min": 1,
      "column": "father_name"
    },
    {
      "key": "fatherOccupation",
      "kind": "text",
      "max": 120,
      "required": false,
      "min": 1,
      "column": "father_occupation"
    },
    {
      "key": "motherName",
      "kind": "text",
      "max": 100,
      "required": false,
      "min": 1,
      "column": "mother_name"
    },
    {
      "key": "motherOccupation",
      "kind": "text",
      "max": 120,
      "required": false,
      "min": 1,
      "column": "mother_occupation"
    },
    {
      "key": "familyType",
      "kind": "master",
      "group": "familyTypes",
      "required": false,
      "other": true,
      "column": "family_type_id",
      "otherColumn": "family_type_other"
    },
    {
      "key": "familyLocation",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "family_location"
    },
    {
      "key": "nativeVillage",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "native_village"
    },
    {
      "key": "siblings",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "siblings"
    },
    {
      "key": "brothersCount",
      "kind": "master",
      "group": "siblingCounts",
      "required": false,
      "other": true,
      "numeric": true,
      "column": "brothers_count_id",
      "otherColumn": "brothers_count_other"
    },
    {
      "key": "sistersCount",
      "kind": "master",
      "group": "siblingCounts",
      "required": false,
      "other": true,
      "numeric": true,
      "column": "sisters_count_id",
      "otherColumn": "sisters_count_other"
    },
    {
      "key": "marriedBrothersCount",
      "kind": "master",
      "group": "marriedSiblingCounts",
      "required": false,
      "other": false,
      "numeric": true,
      "column": "married_brothers_count_id"
    },
    {
      "key": "marriedSistersCount",
      "kind": "master",
      "group": "marriedSiblingCounts",
      "required": false,
      "other": false,
      "numeric": true,
      "column": "married_sisters_count_id"
    },
    {
      "key": "familyAbout",
      "kind": "text",
      "max": 1000,
      "required": false,
      "min": 1,
      "column": "family_about"
    },
    {
      "key": "fatherBedagu",
      "kind": "text",
      "column": "father_bedagu",
      "required": false,
      "max": 120,
      "min": 1
    },
    {
      "key": "motherBedagu",
      "kind": "text",
      "column": "mother_bedagu",
      "required": false,
      "max": 120,
      "min": 1
    }
  ],
  "member_partner_preferences": [
    {
      "key": "partnerAgeMin",
      "kind": "master",
      "group": "ageOptions",
      "required": false,
      "other": false,
      "numeric": true,
      "column": "partner_age_min_id"
    },
    {
      "key": "partnerAgeMax",
      "kind": "master",
      "group": "ageOptions",
      "required": false,
      "other": false,
      "numeric": true,
      "column": "partner_age_max_id"
    },
    {
      "key": "partnerHeightMin",
      "kind": "master",
      "group": "heightOptions",
      "required": false,
      "other": false,
      "column": "partner_height_min_id"
    },
    {
      "key": "partnerHeightMax",
      "kind": "master",
      "group": "heightOptions",
      "required": false,
      "other": false,
      "column": "partner_height_max_id"
    },
    {
      "key": "partnerQualification",
      "kind": "master",
      "group": "qualifications",
      "required": false,
      "other": true,
      "column": "partner_qualification_id",
      "otherColumn": "partner_qualification_other"
    },
    {
      "key": "partnerEducation",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "partner_education"
    },
    {
      "key": "partnerLocation",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "partner_location"
    },
    {
      "key": "partnerSubCommunity",
      "kind": "text",
      "max": 150,
      "required": false,
      "min": 1,
      "column": "partner_sub_community"
    },
    {
      "key": "partnerExpectations",
      "kind": "text",
      "max": 1000,
      "required": false,
      "min": 1,
      "column": "partner_expectations"
    },
    {
      "key": "partnerCaste",
      "kind": "master",
      "group": "castes",
      "required": false,
      "other": true,
      "column": "partner_caste_id",
      "otherColumn": "partner_caste_other"
    },
    {
      "key": "partnerMaritalStatus",
      "kind": "master",
      "group": "maritalStatuses",
      "required": false,
      "other": true,
      "column": "partner_marital_status_id",
      "otherColumn": "partner_marital_status_other"
    },
    {
      "key": "partnerMotherTongue",
      "kind": "master",
      "group": "languages",
      "required": false,
      "other": true,
      "column": "partner_mother_tongue_id",
      "otherColumn": "partner_mother_tongue_other"
    },
    {
      "key": "partnerEmploymentStatus",
      "kind": "master",
      "group": "employmentStatuses",
      "required": false,
      "other": true,
      "column": "partner_employment_status_id",
      "otherColumn": "partner_employment_status_other"
    },
    {
      "key": "partnerEmploymentSector",
      "kind": "master",
      "group": "employmentSectors",
      "required": false,
      "other": true,
      "column": "partner_employment_sector_id",
      "otherColumn": "partner_employment_sector_other"
    },
    {
      "key": "partnerAnnualIncome",
      "kind": "master",
      "group": "incomeRanges",
      "required": false,
      "other": true,
      "column": "partner_annual_income_id",
      "otherColumn": "partner_annual_income_other"
    },
    {
      "key": "partnerNativeState",
      "kind": "master",
      "group": "states",
      "required": false,
      "other": true,
      "column": "partner_native_state_id",
      "otherColumn": "partner_native_state_other"
    },
    {
      "key": "partnerNativeDistrict",
      "kind": "master",
      "group": "districts",
      "required": false,
      "other": true,
      "parent": "partnerNativeState",
      "column": "partner_native_district_id",
      "otherColumn": "partner_native_district_other"
    },
    { "key": "partnerOccupations", "kind": "masterList", "group": "occupations", "required": false, "other": true, "column": "partner_occupation_ids", "otherColumn": "partner_occupations_other" },
    {
      "key": "partnerOccupation",
      "kind": "text",
      "max": 120,
      "required": false,
      "min": 1,
      "column": "partner_occupation"
    },
    {
      "key": "partnerEatingHabits",
      "kind": "master",
      "group": "eatingHabits",
      "required": false,
      "other": false,
      "column": "partner_eating_habits_id"
    },
    {
      "key": "partnerSmokingHabits",
      "kind": "master",
      "group": "smokingHabits",
      "required": false,
      "other": false,
      "column": "partner_smoking_habits_id"
    },
    {
      "key": "partnerDrinkingHabits",
      "kind": "master",
      "group": "drinkingHabits",
      "required": false,
      "other": false,
      "column": "partner_drinking_habits_id"
    },
    {
      "key": "partnerPhysicalStatus",
      "kind": "master",
      "column": "partner_physical_status_id",
      "required": false,
      "group": "physicalStatuses",
      "other": false
    },
    {
      "key": "partnerRashi",
      "kind": "master",
      "column": "partner_rashi_id",
      "required": false,
      "group": "rashis",
      "other": true,
      "otherColumn": "partner_rashi_other"
    },
    {
      "key": "partnerNakshatra",
      "kind": "master",
      "column": "partner_nakshatra_id",
      "required": false,
      "group": "nakshatras",
      "other": true,
      "otherColumn": "partner_nakshatra_other"
    },
    {
      "key": "partnerKujaDosham",
      "kind": "master",
      "column": "partner_kuja_dosham_id",
      "required": false,
      "group": "kujaDoshamOptions",
      "other": false
    },
    {
      "key": "partnerCitizenship",
      "kind": "master",
      "column": "partner_citizenship_id",
      "required": false,
      "group": "citizenships",
      "other": true,
      "otherColumn": "partner_citizenship_other"
    },
    {
      "key": "partnerQualifications",
      "kind": "masterList",
      "column": "partner_qualification_ids",
      "required": false,
      "group": "qualifications",
      "other": true,
      "otherColumn": "partner_qualifications_other"
    },
    {
      "key": "partnerCourses",
      "kind": "masterList",
      "column": "partner_course_ids",
      "required": false,
      "group": "courses",
      "other": true,
      "otherColumn": "partner_courses_other"
    }
  ]
};
