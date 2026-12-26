import { INDIA_STATES, getDistrictOptions } from "./indiaDistricts.js";

import {
  EDUCATION_COURSES,
  AGE_OPTIONS,
  HEIGHTS,
  QUALIFICATION_OPTIONS,
  getPartnerCourseOptions,
} from "./biodataOptions.js";

// ==========================================
// Required Personal Details
// ==========================================

const requiredPersonal = {
  profileFor: "Select who the profile is for.",
  fullName: "Enter your full name.",
  dateOfBirth: "Enter your date of birth.",
  timeOfBirth: "Enter your time of birth or select Not known.",
  placeOfBirth: "Enter your place of birth.",
  gender: "Select gender.",
  caste: "Select caste.",
  maritalStatus: "Select marital status.",
  height: "Select height.",
  physicalStatus: "Select physical status.",
  motherTongue: "Select mother tongue.",
  nativeState: "Select your native state or union territory.",
  nativeDistrict: "Enter your native district.",
  currentCity: "Enter your current city.",
  mobile: "Enter your mobile number.",
  email: "Enter your email address.",
  aboutMe: "Tell us a little about yourself.",
};

const isBlank = (value) => typeof value !== "string" || !value.trim();

// ==========================================
// Age calculation
// ==========================================

export function getAge(dateString, today = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString ?? "")) {
    return null;
  }

  const [year, month, day] = dateString.split("-").map(Number);

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date > today
  ) {
    return null;
  }

  let age = today.getFullYear() - year;

  if (
    today.getMonth() < month - 1 ||
    (today.getMonth() === month - 1 && today.getDate() < day)
  ) {
    age--;
  }

  return age;
}

// ==========================================
// Minimum adult date of birth
// ==========================================

export function getAdultDateLimit(today = new Date()) {
  const limit = new Date(today);

  limit.setFullYear(today.getFullYear() - 18);

  // Handle leap years.

  if (limit.getMonth() !== today.getMonth()) {
    limit.setDate(0);
  }

  return [
    limit.getFullYear(),

    String(limit.getMonth() + 1).padStart(2, "0"),

    String(limit.getDate()).padStart(2, "0"),
  ].join("-");
}

// ==========================================
// Height conversion helper
// Used by Partner Preferences
// ==========================================

export function heightToInches(height) {
  if (typeof height !== "string") {
    return null;
  }

  const match = height.trim().match(/^(\d+)\s*ft\s*(\d+)\s*in$/i);

  if (!match) {
    return null;
  }

  const feet = Number(match[1]);
  const inches = Number(match[2]);

  if (!Number.isSafeInteger(feet) || feet <= 0 || inches > 11) {
    return null;
  }

  const totalInches = feet * 12 + inches;

  return Number.isSafeInteger(totalInches) ? totalInches : null;
}

// ==========================================
// Sibling count helper
// ==========================================

export const getSiblingCount = (selectedValue, otherValue) => {
  const isOther = selectedValue === "Other";

  const value = isOther ? otherValue : selectedValue;

  // Empty values are allowed.

  if (value === undefined || value === null || value === "") {
    return null;
  }

  // Only whole numbers are allowed.

  if (!/^\d+$/.test(String(value))) {
    return null;
  }

  const count = Number(value);

  const minimum = isOther ? 11 : 0;
  const maximum = isOther ? 99 : 10;

  if (!Number.isInteger(count) || count < minimum || count > maximum) {
    return null;
  }

  return count;
};

// ==========================================
// Main step validation
// ==========================================

export function validateStep(step, v, today = new Date()) {
  const errors = {};

  // Common required field validation.

  const requireFields = (fields) => {
    for (const [name, message] of Object.entries(fields)) {
      if (isBlank(v[name])) {
        errors[name] = message;
      }
    }
  };

  // ==========================================
  // Step 1 - Personal Details Validation
  // ==========================================

  if (step === 0) {
    requireFields(requiredPersonal);

    // Mandatory Other fields.

    const mandatoryOther = {
      profileFor: "Specify who created the profile.",
      caste: "Enter your caste.",
      maritalStatus: "Specify marital status.",
      height: "Enter your height.",
      motherTongue: "Enter your mother tongue.",
      nativeState: "Enter your native state or territory.",
      nativeDistrict: "Enter your native district.",
    };

    for (const [key, message] of Object.entries(mandatoryOther)) {
      if (v[key] === "Other" && isBlank(v[`${key}Other`])) {
        errors[`${key}Other`] = message;
      }
    }

    // Caste validation.

    if (v.caste && !["Devanga", "Nekara", "Other"].includes(v.caste)) {
      errors.caste = "Select a caste.";
    }

    // Native state validation.

    if (
      v.nativeState &&
      v.nativeState !== "Other" &&
      !INDIA_STATES.includes(v.nativeState)
    ) {
      errors.nativeState = "Select a valid state or union territory.";
    }

    // Native district validation.

    if (
      v.nativeDistrict &&
      v.nativeDistrict !== "Other" &&
      !getDistrictOptions(v.nativeState).includes(v.nativeDistrict)
    ) {
      errors.nativeDistrict =
        "Select a district belonging to the selected state.";
    }

    // Full name validation.

    if (!errors.fullName && v.fullName.trim().length < 2) {
      errors.fullName = "Enter at least 2 characters.";
    }

    // Date of birth validation.

    if (!errors.dateOfBirth) {
      const age = getAge(v.dateOfBirth, today);

      if (age === null) {
        errors.dateOfBirth = "Enter a valid date of birth.";
      } else if (age < 18) {
        errors.dateOfBirth = "This form is for adults aged 18 or older.";
      }
    }

    // Time of birth validation.

    if (
      !errors.timeOfBirth &&
      v.timeOfBirth !== "unknown" &&
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.timeOfBirth)
    ) {
      errors.timeOfBirth = "Enter a valid time or select Not known.";
    }

    // Mobile number validation.

    if (!errors.mobile && !/^[6-9]\d{9}$/.test(v.mobile.trim())) {
      errors.mobile = "Enter a valid 10-digit Indian mobile number.";
    }

    // Email validation.

    if (!errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) {
      errors.email = "Enter a valid email address.";
    }

    // About me validation.

    if (!errors.aboutMe && v.aboutMe.trim().length < 50) {
      errors.aboutMe = "Enter at least 50 characters.";
    }

    if ((v.aboutMe ?? "").length > 1500) {
      errors.aboutMe = "Use no more than 1500 characters.";
    }

    // Optional weight validation.

    if (v.weight !== "" && v.weight !== undefined && v.weight !== null) {
      if (!Number.isFinite(Number(v.weight)) || Number(v.weight) <= 0) {
        errors.weight = "Enter a positive weight or leave it blank.";
      }

      if (!["kg", "lb", "Other"].includes(v.weightUnit)) {
        errors.weightUnit = "Select a weight unit.";
      }

      if (v.weightUnit === "Other" && isBlank(v.weightUnitOther)) {
        errors.weightUnitOther = "Enter your weight unit.";
      }
    }
  }

  // ==========================================
  // Step 2 - Education and Career Validation
  // ==========================================

  if (step === 1) {
    requireFields({
      education: "Select highest qualification.",

      employmentStatus: "Select employment status.",
    });

    // Other qualification is mandatory.

    if (v.education === "Other") {
      requireFields({
        educationOther: "Enter your qualification.",
      });
    }

    // Validate course against qualification.

    const availableCourses = EDUCATION_COURSES[v.education] ?? [];

    if (
      v.course &&
      v.course !== "Other" &&
      !availableCourses.includes(v.course)
    ) {
      errors.course = "Select a course matching your qualification.";
    }

    // Other employment status is mandatory.

    if (v.employmentStatus === "Other") {
      requireFields({
        employmentStatusOther: "Enter your employment status.",
      });
    }

    // Occupation is required for working individuals.

    if (["Employed", "Self-employed / Business"].includes(v.employmentStatus)) {
      requireFields({
        occupation: "Enter your occupation.",
      });
    }
  }

  // ==========================================
  // Step 3 - Family Details Validation
  // ==========================================

  if (step === 2) {
    const siblingGroups = [
      {
        totalField: "brothersCount",
        otherField: "brothersCountOther",
        marriedField: "marriedBrothersCount",
        label: "brothers",
      },
      {
        totalField: "sistersCount",
        otherField: "sistersCountOther",
        marriedField: "marriedSistersCount",
        label: "sisters",
      },
    ];

    siblingGroups.forEach((group) => {
      const totalValue = v[group.totalField];

      const otherValue = v[group.otherField];

      const marriedValue = v[group.marriedField];

      const total = getSiblingCount(totalValue, otherValue);

      // Validate selected sibling count.

      if (totalValue && totalValue !== "Other" && total === null) {
        errors[group.totalField] = `Select a valid number of ${group.label}.`;
      }

      // Validate Other sibling count.

      if (totalValue === "Other" && otherValue && total === null) {
        errors[group.otherField] = "Enter a whole number between 11 and 99.";
      }

      // Validate married siblings count.

      if (
        marriedValue !== "" &&
        marriedValue !== undefined &&
        marriedValue !== null
      ) {
        const married = Number(marriedValue);

        const isValid =
          /^\d+$/.test(String(marriedValue)) &&
          Number.isInteger(married) &&
          total !== null &&
          married <= total;

        if (!isValid) {
          errors[group.marriedField] =
            `Married ${group.label} cannot exceed the total number of ${group.label}.`;
        }
      }
    });
  }

  // ==========================================
  // Step 4 - Partner Preferences Validation
  // ==========================================

  if (step === 3) {
    // ========================================
    // Age validation
    // ========================================

    for (const key of ["partnerAgeMin", "partnerAgeMax"]) {
      const value = v[key];

      if (
        value !== "" &&
        value !== undefined &&
        value !== null &&
        !AGE_OPTIONS.includes(String(value))
      ) {
        errors[key] = "Select an age between 18 and 120.";
      }
    }

    // Maximum age cannot be less than minimum age.

    if (
      v.partnerAgeMin &&
      v.partnerAgeMax &&
      !errors.partnerAgeMin &&
      !errors.partnerAgeMax &&
      Number(v.partnerAgeMin) > Number(v.partnerAgeMax)
    ) {
      errors.partnerAgeMax = "Maximum age cannot be less than minimum age.";
    }

    // ========================================
    // Height validation
    // ========================================

    const heightValues = {};

    for (const key of ["partnerHeightMin", "partnerHeightMax"]) {
      const selected = v[key];

      // Height preferences are optional.

      if (!selected) {
        continue;
      }

      const isOther = selected === "Other";

      const height = isOther ? v[`${key}Other`] : selected;

      // Other text fields are optional.

      if (isBlank(height)) {
        continue;
      }

      // Validate height against master data.

      if (!isOther && !HEIGHTS.includes(selected)) {
        errors[key] = "Select a valid height.";

        continue;
      }

      // Convert selected height to inches.

      const inches = heightToInches(height);

      if (inches === null) {
        errors[isOther ? `${key}Other` : key] =
          "Enter height in the format 5 ft 2 in.";
      } else {
        heightValues[key] = inches;
      }
    }

    // Maximum height requires a valid minimum height.

    if (v.partnerHeightMax && heightValues.partnerHeightMin === undefined) {
      const field =
        v.partnerHeightMin === "Other"
          ? "partnerHeightMinOther"
          : "partnerHeightMin";

      errors[field] = "Select or enter a valid minimum height first.";
    }

    // Maximum height cannot be less than minimum height.

    if (
      heightValues.partnerHeightMin !== undefined &&
      heightValues.partnerHeightMax !== undefined &&
      heightValues.partnerHeightMin > heightValues.partnerHeightMax
    ) {
      const field =
        v.partnerHeightMax === "Other"
          ? "partnerHeightMaxOther"
          : "partnerHeightMax";

      errors[field] = "Maximum height cannot be less than minimum height.";
    }

    // ========================================
    // Preferred qualification validation
    // ========================================

    const selectedQualifications = Array.isArray(v.partnerQualifications)
      ? v.partnerQualifications
      : [];

    if (
      selectedQualifications.some(
        (qualification) => !QUALIFICATION_OPTIONS.includes(qualification),
      )
    ) {
      errors.partnerQualifications = "Select valid qualifications.";
    }

    // ========================================
    // Preferred course validation
    // ========================================

    const selectedCourses = Array.isArray(v.partnerCourses)
      ? v.partnerCourses
      : [];

    const availableCourses = getPartnerCourseOptions(selectedQualifications);

    if (
      selectedCourses.some(
        (course) => course !== "Other" && !availableCourses.includes(course),
      )
    ) {
      errors.partnerCourses =
        "Select courses matching the preferred qualifications.";
    }

    // ========================================
    // Preferred State / UT validation
    // ========================================

    if (
      v.partnerState &&
      v.partnerState !== "Other" &&
      !INDIA_STATES.includes(v.partnerState)
    ) {
      errors.partnerState = "Select a valid state or union territory.";
    }

    // ========================================
    // Preferred district validation
    // ========================================

    // District requires a state selection.

    if (v.partnerDistrict && !v.partnerState) {
      errors.partnerState = "Select a state before selecting a district.";
    }

    // District must belong to selected state.

    if (
      v.partnerDistrict &&
      v.partnerDistrict !== "Other" &&
      !getDistrictOptions(v.partnerState).includes(v.partnerDistrict)
    ) {
      errors.partnerDistrict =
        "Select a district belonging to the selected state.";
    }

    // ========================================
    // Partner expectations validation
    // ========================================

    if ((v.partnerExpectations ?? "").length > 1000) {
      errors.partnerExpectations = "Use no more than 1000 characters.";
    }
  }

  // ==========================================
  // Step 5 - Photo and consent validation
  // ==========================================

  if (step === 4 && v.consent !== true) {
    errors.consent =
      "Please confirm the declaration and accept the Terms of Service and Privacy Policy.";
  }

  return errors;
}

// ==========================================
// Validate all steps before final submission
// ==========================================

export function findInvalidStep(values) {
  for (let step = 0; step < 5; step++) {
    const errors = validateStep(step, values);

    if (Object.keys(errors).length > 0) {
      return {
        step,
        errors,
      };
    }
  }

  return null;
}

// ==========================================
// Photo and password configuration
// ==========================================

export const PHOTO_LIMIT = 5 * 1024 * 1024;

export const MAX_PROFILE_PHOTOS = 3;

export const MIN_PASSWORD_LENGTH = 8;

export const MAX_PASSWORD_LENGTH = 128;

export const ALLOWED_PHOTO_TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

// ==========================================
// Individual photo validation
// ==========================================

export function validatePhoto(file) {
  if (!file) {
    return "Please select a photo.";
  }

  const extension = file.name.split(".").pop().toLowerCase();

  const expectedType = ALLOWED_PHOTO_TYPES[extension];

  if (!Object.hasOwn(ALLOWED_PHOTO_TYPES, extension)) {
    return "Only JPG, JPEG and PNG photos are allowed.";
  }

  if (file.type && file.type !== expectedType) {
    return "Only JPG, JPEG and PNG photos are allowed.";
  }

  if (file.size === 0) {
    return "The selected photo is empty.";
  }

  if (file.size > PHOTO_LIMIT) {
    return "Each photo must be 5 MB or smaller.";
  }

  return "";
}

// ==========================================
// Profile photo collection validation
// ==========================================

export function validateProfilePhotos(photos, primaryPhotoId) {
  if (!Array.isArray(photos) || photos.length === 0) {
    return "Please select at least one profile photo.";
  }

  if (photos.length > MAX_PROFILE_PHOTOS) {
    return "You can select a maximum of 3 photos.";
  }

  for (const photo of photos) {
    const error = validatePhoto(photo.file);

    if (error) {
      return error;
    }
  }

  const hasPrimaryPhoto = photos.some((photo) => photo.id === primaryPhotoId);

  if (!hasPrimaryPhoto) {
    return "Please select a primary photo.";
  }

  return "";
}

// ==========================================
// Password validation
// ==========================================

export function validatePasswords({
  password = "",
  confirmPassword = "",
} = {}) {
  const errors = {};

  if (!password) {
    errors.password = "Please create a password.";
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (password.length > MAX_PASSWORD_LENGTH) {
    errors.password = `Password cannot exceed ${MAX_PASSWORD_LENGTH} characters.`;
  } else if (!password.trim()) {
    errors.password = "Password cannot contain only spaces.";
  }

  if (!confirmPassword) {
    errors.confirmPassword = "Please confirm your password.";
  } else if (password !== confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}
