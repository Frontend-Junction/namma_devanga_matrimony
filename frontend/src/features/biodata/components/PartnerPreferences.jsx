import { Field, FormGrid, GroupTitle } from "./Fields.jsx";

import {
  PreferenceSelect,
  PreferenceMultiSelect,
} from "./PreferenceFields.jsx";

import {
  AGE_OPTIONS,
  CASTES,
  MARITAL_STATUSES,
  PHYSICAL_STATUSES,
  HEIGHTS,
  LANGUAGES,
  EATING_HABITS,
  SMOKING_HABITS,
  DRINKING_HABITS,
  NAKSHATRAS,
  KUJA_DOSHAM_OPTIONS,
  QUALIFICATION_OPTIONS,
  EMPLOYMENT,
  EMPLOYMENT_SECTORS,
  ANNUAL_INCOME_RANGES,
  COUNTRIES,
  getPartnerCourseOptions,
} from "../biodataOptions.js";

import { INDIA_STATES, getDistrictOptions } from "../indiaDistricts.js";

import { heightToInches } from "../biodataValidation.js";

import { useBiodataForm } from "../formContext.js";

export default function PartnerPreferences() {
  const { values, onChange } = useBiodataForm();

  // =====================================
  // Age dependency
  // =====================================

  const minimumAge = values.partnerAgeMin || "";

  const maximumAgeOptions = AGE_OPTIONS.filter(
    (age) => !minimumAge || Number(age) >= Number(minimumAge),
  );

  // =====================================
  // Height dependency
  // =====================================

  const minimumHeight =
    values.partnerHeightMin === "Other"
      ? values.partnerHeightMinOther
      : values.partnerHeightMin;

  const minimumHeightInches = heightToInches(minimumHeight);

  const maximumHeightOptions =
    minimumHeightInches === null
      ? []
      : HEIGHTS.filter(
          (height) => heightToInches(height) >= minimumHeightInches,
        );

  // =====================================
  // Qualification dependency
  // =====================================

  const qualifications = values.partnerQualifications ?? [];

  const selectedCourses = values.partnerCourses ?? [];

  const courseOptions = getPartnerCourseOptions(qualifications);

  // =====================================
  // Location dependency
  // =====================================

  const selectedState = values.partnerState || "";

  const districtOptions =
    selectedState === "Other" ? [] : getDistrictOptions(selectedState);

  // =====================================
  // Event handlers
  // =====================================

  function handleMinimumAgeChange(value) {
    if (
      value &&
      values.partnerAgeMax &&
      Number(values.partnerAgeMax) < Number(value)
    ) {
      onChange("partnerAgeMax", "");
    }
  }

  function handleMinimumHeightChange() {
    onChange("partnerHeightMax", "");
    onChange("partnerHeightMaxOther", "");
  }

  function handleQualificationChange(nextQualifications) {
    const availableCourses = getPartnerCourseOptions(nextQualifications);

    const validCourses = selectedCourses.filter(
      (course) => course === "Other" || availableCourses.includes(course),
    );

    onChange("partnerCourses", validCourses);

    if (!validCourses.includes("Other")) {
      onChange("partnerCoursesOther", "");
    }
  }

  function handleStateChange() {
    onChange("partnerDistrict", "");
    onChange("partnerDistrictOther", "");
    onChange("partnerLocation", "");
  }

  function handleDistrictChange() {
    onChange("partnerLocation", "");
  }

  return (
    <div className="space-y-8">
      {/* Information */}

      <div
        className="
          rounded-xl border border-accent/30
          bg-cream/70 px-4 py-3
        "
      >
        <p className="text-sm leading-6 text-text-muted">
          All partner preferences are optional. Select <strong>Any</strong> if
          you are open to different matches.
        </p>
      </div>

      {/* =====================================
          Basic preferences
          ===================================== */}

      <section>
        <GroupTitle>Basic preferences</GroupTitle>

        <FormGrid>
          <PreferenceSelect
            name="partnerMaritalStatus"
            label="Marital status"
            options={MARITAL_STATUSES}
            otherPlaceholder="Enter preferred marital status"
            wide
          />

          <PreferenceSelect
            name="partnerAgeMin"
            label="Minimum age (years)"
            options={AGE_OPTIONS}
            placeholder="Any minimum age"
            allowOther={false}
            onSelectionChange={handleMinimumAgeChange}
          />

          <PreferenceSelect
            name="partnerAgeMax"
            label="Maximum age (years)"
            options={maximumAgeOptions}
            placeholder="Any maximum age"
            allowOther={false}
          />

          <PreferenceSelect
            name="partnerHeightMin"
            label="Minimum height"
            options={HEIGHTS}
            placeholder="Any minimum height"
            otherPlaceholder="e.g. 4 ft 10 in"
            onSelectionChange={handleMinimumHeightChange}
            onOtherValueChange={handleMinimumHeightChange}
          />

          <PreferenceSelect
            name="partnerHeightMax"
            label="Maximum height"
            options={maximumHeightOptions}
            disabled={minimumHeightInches === null}
            placeholder={
              minimumHeightInches === null
                ? "Select minimum height first"
                : "Any maximum height"
            }
            otherPlaceholder="e.g. 5 ft 8 in"
          />

          <PreferenceSelect
            name="partnerMotherTongue"
            label="Mother tongue"
            options={LANGUAGES}
            placeholder="Any mother tongue"
            otherPlaceholder="Enter preferred mother tongue"
          />

          <PreferenceSelect
            name="partnerPhysicalStatus"
            label="Physical status"
            options={PHYSICAL_STATUSES}
            otherPlaceholder="Specify physical status preference"
          />

          <PreferenceSelect
            name="partnerCaste"
            label="Caste"
            options={CASTES}
            placeholder="Any caste"
            otherPlaceholder="Enter preferred caste"
          />

          <Field
            name="partnerSubCommunity"
            label="Sub-caste"
            placeholder="Enter preferred sub-caste, if any"
            maxLength={150}
          />
        </FormGrid>
      </section>

      {/* =====================================
          Lifestyle preferences
          ===================================== */}

      <section>
        <GroupTitle>Lifestyle preferences</GroupTitle>

        <FormGrid>
          <PreferenceSelect
            name="partnerEatingHabits"
            label="Eating habits"
            options={EATING_HABITS}
            otherPlaceholder="Specify dietary preference"
          />

          <PreferenceSelect
            name="partnerDrinkingHabits"
            label="Drinking habits"
            options={DRINKING_HABITS}
            otherPlaceholder="Specify drinking preference"
          />

          <PreferenceSelect
            name="partnerSmokingHabits"
            label="Smoking habits"
            options={SMOKING_HABITS}
            otherPlaceholder="Specify smoking preference"
          />
        </FormGrid>
      </section>

      {/* =====================================
          Horoscope preferences
          ===================================== */}

      <section>
        <GroupTitle>Horoscope preferences</GroupTitle>

        <FormGrid>
          <PreferenceSelect
            name="partnerNakshatra"
            label="Star / Nakshatra"
            options={NAKSHATRAS}
            placeholder="Any Nakshatra"
            otherPlaceholder="Enter preferred Nakshatra"
          />

          <PreferenceSelect
            name="partnerKujaDosham"
            label="Kuja Dosham"
            options={KUJA_DOSHAM_OPTIONS}
            otherPlaceholder="Specify horoscope preference"
          />
        </FormGrid>
      </section>

      {/* =====================================
          Education and career preferences
          ===================================== */}

      <section>
        <GroupTitle>Education & career preferences</GroupTitle>

        <FormGrid>
          <PreferenceMultiSelect
            name="partnerQualifications"
            label="Preferred qualifications"
            options={QUALIFICATION_OPTIONS}
            placeholder="Select qualifications to add"
            otherPlaceholder="Enter another qualification"
            onSelectionChange={handleQualificationChange}
            wide
          />

          <PreferenceMultiSelect
            name="partnerCourses"
            label="Course / Specialisation"
            options={courseOptions}
            placeholder="Select courses to add"
            otherPlaceholder="e.g. Agricultural Engineering"
            wide
          />

          <Field
            name="partnerEducation"
            label="Additional education preference"
            placeholder="e.g. Prefer a graduate in Engineering or Medicine"
            maxLength={150}
            wide
          />

          <PreferenceSelect
            name="partnerEmploymentStatus"
            label="Employment status"
            options={EMPLOYMENT}
            otherPlaceholder="Specify employment status"
          />

          <PreferenceSelect
            name="partnerEmployedIn"
            label="Employed in"
            options={EMPLOYMENT_SECTORS}
            otherPlaceholder="e.g. Non-profit organisation"
          />

          <Field
            name="partnerOccupation"
            label="Occupation / Designation"
            placeholder="e.g. Software Engineer, Doctor, Teacher"
            maxLength={150}
          />

          <PreferenceSelect
            name="partnerAnnualIncome"
            label="Annual income range"
            options={ANNUAL_INCOME_RANGES}
            otherPlaceholder="e.g. ₹15–25 lakh per annum"
          />
        </FormGrid>
      </section>

      {/* =====================================
          Location preferences
          ===================================== */}

      <section>
        <GroupTitle>Location preferences</GroupTitle>

        <FormGrid>
          <PreferenceSelect
            name="partnerState"
            label="Preferred state / UT"
            options={INDIA_STATES}
            placeholder="Any state / UT"
            allowOther={true}
            otherPlaceholder={"e.g. Ontario, Canada or California, USA"}
            onSelectionChange={handleStateChange}
            onOtherValueChange={handleStateChange}
          />

          <PreferenceSelect
            name="partnerDistrict"
            label="Preferred district"
            options={districtOptions}
            disabled={!selectedState}
            placeholder={
              selectedState ? "Any district" : "Select state / UT first"
            }
            allowOther={true}
            otherPlaceholder={"Enter preferred district or region"}
            onSelectionChange={handleDistrictChange}
            onOtherValueChange={handleDistrictChange}
          />

          <Field
            name="partnerLocation"
            label="Preferred city / town"
            placeholder="e.g. Bengaluru, Mysuru, London"
            maxLength={150}
          />

          <PreferenceSelect
            name="partnerCitizenship"
            label="Citizenship"
            options={COUNTRIES}
            placeholder="Any citizenship"
            otherPlaceholder="Enter preferred citizenship"
          />
        </FormGrid>
      </section>

      {/* =====================================
          Partner expectations
          ===================================== */}

      <section>
        <GroupTitle>Partner expectations</GroupTitle>

        <Field
          name="partnerExpectations"
          label="Describe your expectations"
          rows={5}
          maxLength={1000}
          placeholder={
            "e.g. Looking for an understanding, " +
            "family-oriented partner who respects " +
            "our traditions, values mutual respect " +
            "and supports each other's career aspirations."
          }
          wide
        />
      </section>
    </div>
  );
}
