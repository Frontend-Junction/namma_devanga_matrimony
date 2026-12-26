import { Field, FormGrid, GroupTitle } from "./Fields.jsx";

import {
  QUALIFICATION_OPTIONS,
  EDUCATION_COURSES,
  EMPLOYMENT,
  ANNUAL_INCOME_RANGES,
} from "../biodataOptions.js";

import { useBiodataForm } from "../formContext.js";

const OTHER = "Other";

const QUALIFICATIONS = Object.keys(EDUCATION_COURSES);

const INCOME_OPTIONS = [
  "Below ₹3 lakh",
  "₹3–5 lakh",
  "₹5–10 lakh",
  "₹10–20 lakh",
  "₹20–50 lakh",
  "Above ₹50 lakh",
  "Prefer not to disclose",
];

const selectClass = `
  w-full min-w-0 rounded-xl border
  bg-white px-3.5 py-3
  text-sm text-text-main outline-none
  transition-colors
  focus:border-accent
  focus:ring-2
  focus:ring-primary/20
  focus:bg-cream/60
  disabled:cursor-not-allowed
  disabled:bg-cream
  disabled:opacity-70
`;

// Reusable dropdown with conditional Other input

const EducationDropdown = ({
  name,
  label,
  options = [],
  required = false,
  disabled = false,
  placeholder = "Select an option",
  otherLabel,
  onSelectionChange,
}) => {
  const { values, errors, onChange } = useBiodataForm();

  const value = values[name] ?? "";
  const otherName = `${name}Other`;
  const error = errors[name];

  // Ensure Other appears only once

  const dropdownOptions = [
    ...new Set([...options.filter((item) => item !== OTHER), OTHER]),
  ];

  const handleChange = (event) => {
    const selectedValue = event.target.value;

    onChange(name, selectedValue);

    // Clear previous custom text

    if (selectedValue !== OTHER) {
      onChange(otherName, "");
    }

    onSelectionChange?.(selectedValue);
  };

  return (
    <div className="min-w-0 space-y-2">
      <label
        htmlFor={`biodata-${name}`}
        className="block text-sm font-semibold text-primary"
      >
        {label}

        {required && <span className="ml-1 text-primary">*</span>}
      </label>

      <select
        id={`biodata-${name}`}
        name={name}
        value={value}
        onChange={handleChange}
        required={required}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `biodata-${name}-error` : undefined}
        className={`
          ${selectClass}
          ${error ? "border-red-600" : "border-border-light"}
        `}
      >
        <option value="">{placeholder}</option>

        {dropdownOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>

      {error && (
        <p
          id={`biodata-${name}-error`}
          className="text-xs font-medium text-red-700"
        >
          {error}
        </p>
      )}

      {/* Display text input when Other is selected */}

      {value === OTHER && !disabled && (
        <Field
          name={otherName}
          label={otherLabel || `Specify ${label}`}
          placeholder={otherLabel || `Enter ${label}`}
          required={required}
          maxLength={150}
        />
      )}
    </div>
  );
};

const EducationDetails = () => {
  const { values, onChange } = useBiodataForm();

  const selectedQualification = values.education;

  // Get courses based on qualification

  const courseOptions = EDUCATION_COURSES[selectedQualification] ?? [];

  const isWorking = ["Employed", "Self-employed / Business"].includes(
    values.employmentStatus,
  );

  // Reset course when qualification changes

  const handleQualificationChange = () => {
    onChange("course", "");
    onChange("courseOther", "");
  };

  // Dynamic occupation placeholder

  const occupationPlaceholder =
    values.employmentStatus === "Self-employed / Business"
      ? "e.g. Entrepreneur, Business Owner"
      : "e.g. Software Engineer, Doctor, Teacher";

  return (
    <div className="space-y-8">
      {/* Education Section */}

      <div>
        <GroupTitle>Education</GroupTitle>

        <FormGrid>
          {/* Highest Qualification */}

          <EducationDropdown
            name="education"
            label="Highest qualification"
            options={QUALIFICATION_OPTIONS}
            required
            placeholder="Select qualification"
            otherLabel="Specify qualification"
            onSelectionChange={handleQualificationChange}
          />

          {/* Dependent Course Dropdown */}

          <EducationDropdown
            name="course"
            label="Course / Specialisation"
            options={courseOptions}
            disabled={!selectedQualification}
            placeholder={
              selectedQualification
                ? "Select course / specialisation"
                : "Select qualification first"
            }
            otherLabel="Specify course / specialisation"
          />

          {/* Institution */}

          <Field
            name="institution"
            label="College / University"
            placeholder="Enter college or university name"
            maxLength={180}
            wide
          />
        </FormGrid>
      </div>

      {/* Career Section */}

      <div>
        <GroupTitle>Career</GroupTitle>

        <FormGrid>
          {/* Employment Status */}

          <EducationDropdown
            name="employmentStatus"
            label="Employment status"
            options={EMPLOYMENT}
            required
            placeholder="Select employment status"
            otherLabel="Specify employment status"
          />

          {/* Occupation / Designation */}

          <Field
            name="occupation"
            label="Occupation / Designation"
            required={isWorking}
            placeholder={occupationPlaceholder}
            maxLength={150}
            hint="Enter your job title, profession or business role."
          />

          {/* Company */}

          <Field
            name="employer"
            label="Company / Business name"
            placeholder="e.g. Infosys, TCS, Own Business"
            maxLength={150}
          />

          {/* Work Location */}

          <Field
            name="workLocation"
            label="Work location"
            placeholder="e.g. Bengaluru, India"
            maxLength={150}
          />

          {/* Annual Income */}

          <EducationDropdown
            name="annualIncome"
            label="Annual income range"
            options={[...ANNUAL_INCOME_RANGES, "Prefer not to disclose"]}
            placeholder="Select annual income"
            otherLabel="Specify annual income"
          />
        </FormGrid>
      </div>
    </div>
  );
};

export default EducationDetails;
