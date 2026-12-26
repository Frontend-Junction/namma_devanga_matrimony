import { Field, FormGrid, GroupTitle } from "./Fields.jsx";

import { FAMILY_TYPES, SIBLING_COUNTS } from "../biodataOptions.js";

import { useBiodataForm } from "../formContext.js";

import { getSiblingCount } from "../biodataValidation.js";

// Common dropdown and input styling

const inputClass = `
  w-full min-w-0 rounded-xl border
  bg-white px-3.5 py-3
  text-sm text-text-main
  outline-none
  transition-colors duration-200
  placeholder:text-text-muted/80

  focus:border-accent
  focus:ring-2
  focus:ring-primary/20
  focus:bg-cream/60

  disabled:cursor-not-allowed
  disabled:bg-cream
  disabled:opacity-70
`;

// ==========================================
// Reusable Family Dropdown
// ==========================================

const FamilyDropdown = ({
  name,
  label,
  options = [],
  placeholder = "Select an option",
  disabled = false,
  onSelectionChange,
}) => {
  const { values, errors, onChange } = useBiodataForm();

  const error = errors[name];

  const handleChange = (event) => {
    const selectedValue = event.target.value;

    onChange(name, selectedValue);

    onSelectionChange?.(selectedValue);
  };

  return (
    <div className="min-w-0 space-y-1.5">
      {/* Label */}

      <label
        htmlFor={`biodata-${name}`}
        className="block text-sm font-semibold text-primary"
      >
        {label}
      </label>

      {/* Dropdown */}

      <select
        id={`biodata-${name}`}
        name={name}
        value={values[name] ?? ""}
        onChange={handleChange}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `biodata-${name}-error` : undefined}
        className={`
          ${inputClass}
          ${error ? "border-red-600" : "border-border-light"}
        `}
      >
        <option value="">{placeholder}</option>

        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>

      {/* Validation Message */}

      {error && (
        <p
          id={`biodata-${name}-error`}
          className="text-xs font-medium text-red-700"
        >
          {error}
        </p>
      )}
    </div>
  );
};

// ==========================================
// Sibling Count Field
// ==========================================

const SiblingCountField = ({ name, label, marriedField }) => {
  const { values, errors, onChange } = useBiodataForm();

  const otherName = `${name}Other`;

  // Handle sibling count changes

  const handleCountChange = (selectedValue) => {
    // Clear previously entered Other value

    onChange(otherName, "");

    // Reset corresponding married sibling count

    onChange(marriedField, selectedValue === "0" ? "0" : "");
  };

  // Handle custom sibling count

  const handleOtherChange = (event) => {
    onChange(otherName, event.target.value);

    // Reset married count whenever total changes

    onChange(marriedField, "");
  };

  return (
    <div className="space-y-2">
      <FamilyDropdown
        name={name}
        label={label}
        options={SIBLING_COUNTS}
        placeholder="Select number"
        onSelectionChange={handleCountChange}
      />

      {/* Display custom input when Other selected */}

      {values[name] === "Other" && (
        <div className="space-y-1.5">
          <label
            htmlFor={`biodata-${otherName}`}
            className="block text-sm font-semibold text-primary"
          >
            Specify number
          </label>

          <input
            id={`biodata-${otherName}`}
            name={otherName}
            type="number"
            min={11}
            max={99}
            step={1}
            placeholder="e.g. 12"
            value={values[otherName] ?? ""}
            onChange={handleOtherChange}
            aria-invalid={Boolean(errors[otherName])}
            aria-describedby={
              errors[otherName] ? `biodata-${otherName}-error` : undefined
            }
            className={`
              ${inputClass}
              ${errors[otherName] ? "border-red-600" : "border-border-light"}
            `}
          />

          {errors[otherName] && (
            <p
              id={`biodata-${otherName}-error`}
              className="text-xs text-red-700"
            >
              {errors[otherName]}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

// ==========================================
// Main Family Details Component
// ==========================================

const FamilyDetails = () => {
  const { values, onChange } = useBiodataForm();

  // Get total brothers

  const brothers = getSiblingCount(
    values.brothersCount,
    values.brothersCountOther,
  );

  // Get total sisters

  const sisters = getSiblingCount(
    values.sistersCount,
    values.sistersCountOther,
  );

  // Generate married brothers options

  const marriedBrotherOptions =
    brothers === null
      ? []
      : Array.from({ length: brothers + 1 }, (_, index) => String(index));

  // Generate married sisters options

  const marriedSisterOptions =
    sisters === null
      ? []
      : Array.from({ length: sisters + 1 }, (_, index) => String(index));

  return (
    <div className="space-y-8">
      {/* Introduction */}

      <p className="text-sm leading-6 text-text-muted">
        Share your family background, heritage, cultural traditions and family
        values. All family details are optional.
      </p>

      {/* ==================================
          Parents' Details
      ================================== */}

      <div>
        <GroupTitle>Parents' Details</GroupTitle>

        <FormGrid>
          {/* Father's Name */}

          <Field
            name="fatherName"
            label="Father's name"
            placeholder="Enter father name"
            maxLength={100}
          />

          {/* Father's Occupation */}

          <Field
            name="fatherOccupation"
            label="Father's occupation"
            placeholder="e.g. Weaver, Business Owner, Farmer"
            maxLength={120}
          />

          {/* Mother's Name */}

          <Field
            name="motherName"
            label="Mother's name"
            placeholder="Enter mother name"
            maxLength={100}
          />

          {/* Mother's Occupation */}

          <Field
            name="motherOccupation"
            label="Mother's occupation"
            placeholder="e.g. Homemaker, Teacher, Tailor"
            maxLength={120}
          />

          {/* Father's Bedagu */}

          <Field
            name="fatherBedagu"
            label="Father's Bedagu"
            placeholder="Enter father's ancestral Bedagu"
            maxLength={100}
          />

          {/* Mother's Bedagu */}

          <Field
            name="motherBedagu"
            label="Mother's Bedagu"
            placeholder="Enter mother's ancestral Bedagu"
            maxLength={100}
          />
        </FormGrid>
      </div>

      {/* ==================================
          Family Information
      ================================== */}

      <div>
        <GroupTitle>Family Information</GroupTitle>

        <FormGrid>
          {/* Family Type */}

          <div className="space-y-2">
            <FamilyDropdown
              name="familyType"
              label="Family type"
              options={FAMILY_TYPES}
              placeholder="Select family type"
              onSelectionChange={(value) => {
                if (value !== "Other") {
                  onChange("familyTypeOther", "");
                }
              }}
            />

            {/* Other Family Type */}

            {values.familyType === "Other" && (
              <Field
                name="familyTypeOther"
                label="Specify family type"
                placeholder="e.g. Single-parent family"
                maxLength={100}
              />
            )}
          </div>

          {/* Family Location */}

          <Field
            name="familyLocation"
            label="Family location"
            placeholder="e.g. Mysuru, Karnataka"
            maxLength={150}
          />
        </FormGrid>
      </div>

      {/* ==================================
          Sibling Details
      ================================== */}

      <div>
        <GroupTitle>Sibling Details</GroupTitle>

        <FormGrid>
          {/* Number of Brothers */}

          <SiblingCountField
            name="brothersCount"
            label="No. of brothers"
            marriedField="marriedBrothersCount"
          />

          {/* Number of Sisters */}

          <SiblingCountField
            name="sistersCount"
            label="No. of sisters"
            marriedField="marriedSistersCount"
          />

          {/* Number of Brothers Married */}

          <FamilyDropdown
            name="marriedBrothersCount"
            label="No. of brothers married"
            options={marriedBrotherOptions}
            placeholder={
              brothers === null
                ? "Select brothers count first"
                : brothers === 0
                  ? "No brothers"
                  : "Select married brothers"
            }
            disabled={brothers === null || brothers === 0}
          />

          {/* Number of Sisters Married */}

          <FamilyDropdown
            name="marriedSistersCount"
            label="No. of sisters married"
            options={marriedSisterOptions}
            placeholder={
              sisters === null
                ? "Select sisters count first"
                : sisters === 0
                  ? "No sisters"
                  : "Select married sisters"
            }
            disabled={sisters === null || sisters === 0}
          />
        </FormGrid>
      </div>

      {/* ==================================
          About Family
      ================================== */}

      <div>
        <GroupTitle>About Family</GroupTitle>

        <FormGrid>
          <Field
            name="familyAbout"
            label="About your family"
            wide
            rows={5}
            maxLength={1000}
            placeholder="e.g. We belong to a close-knit Devanga/Nekara family with traditional values and a modern outlook. We value education, cultural traditions, mutual respect and family bonding."
          />
        </FormGrid>
      </div>
    </div>
  );
};

export default FamilyDetails;
