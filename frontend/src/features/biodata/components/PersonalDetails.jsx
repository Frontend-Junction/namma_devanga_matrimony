import { X } from "lucide-react";

import { Field, Choices, FormGrid, GroupTitle } from "./Fields.jsx";

import {
  CASTES,
  MARITAL_STATUSES,
  PHYSICAL_STATUSES,
  HEIGHTS,
  LANGUAGES,
  RASHIS,
  NAKSHATRAS,
  KUJA_DOSHAM_OPTIONS,
  EATING_HABITS,
  SMOKING_HABITS,
  DRINKING_HABITS,
} from "../biodataOptions.js";

import { INDIA_STATES, getDistrictOptions } from "../indiaDistricts.js";

import { getAdultDateLimit } from "../biodataValidation.js";

import { useBiodataForm } from "../formContext.js";
import ContactVerificationField from "./ContactVerificationField";
// ==========================================
// Local constants
// ==========================================

const OTHER = "Other";

const PROFILE_CREATORS = [
  "Self",
  "Parent",
  "Brother",
  "Sister",
  "Relative",
  "Guardian",
  "Friend",
];

const selectClass =
  "w-full min-w-0 rounded-xl border bg-white " +
  "px-3.5 py-3 text-sm text-text-main " +
  "outline-none transition-colors " +
  "focus:border-accent focus:ring-2 " +
  "focus:ring-primary/20 focus:bg-cream/60 " +
  "disabled:cursor-not-allowed disabled:bg-cream " +
  "disabled:opacity-70 motion-reduce:transition-none";

// Add Other option without duplicate values.

const withOther = (options) => [
  ...new Set([...options.filter((option) => option !== OTHER), OTHER]),
];

// ==========================================
// Reusable dropdown with Other option
// ==========================================

function SelectWithOther({
  name,
  label,
  options,
  required = false,
  disabled = false,
  placeholder = "Select an option",
  otherLabel = `Specify ${label.toLowerCase()}`,
  onSelectionChange,
  wide = false,
}) {
  const { values, errors, onChange } = useBiodataForm();

  const value = values[name] ?? "";

  const otherName = `${name}Other`;

  const error = errors[name];

  function handleChange(event) {
    const selected = event.target.value;

    onChange(name, selected);

    // Clear previous custom value
    // when Other is not selected.

    if (selected !== OTHER) {
      onChange(otherName, "");
    }

    onSelectionChange?.(selected);
  }

  return (
    <div className={`min-w-0 space-y-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <label
        htmlFor={`biodata-${name}`}
        className="block text-sm font-semibold text-primary"
      >
        {label}

        {required && (
          <span className="ml-1 text-primary" aria-hidden="true">
            *
          </span>
        )}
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
        className={`${selectClass} ${
          error ? "border-red-600" : "border-border-light"
        }`}
      >
        <option value="">{placeholder}</option>

        {withOther(options).map((option) => (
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

      {/* Custom Other input */}

      {value === OTHER && !disabled && (
        <Field
          name={otherName}
          label={otherLabel}
          required={required}
          placeholder={otherLabel}
          maxLength={150}
        />
      )}
    </div>
  );
}

// ==========================================
// Multiple language selection dropdown
// ==========================================

function LanguagesDropdown() {
  const { values, onChange } = useBiodataForm();

  const selected = Array.isArray(values.languages) ? values.languages : [];

  function addLanguage(event) {
    const language = event.target.value;

    if (language && !selected.includes(language)) {
      onChange("languages", [...selected, language]);
    }
  }

  function removeLanguage(language) {
    onChange(
      "languages",
      selected.filter((item) => item !== language),
    );

    if (language === OTHER) {
      onChange("languagesOther", "");
    }
  }

  return (
    // Keep the dropdown within one grid column.

    <div className="min-w-0 space-y-1.5">
      <label
        htmlFor="biodata-languages"
        className="block text-sm font-semibold text-primary"
      >
        Languages known
      </label>

      <select
        id="biodata-languages"
        name="languages"
        value=""
        onChange={addLanguage}
        className={`${selectClass} border-border-light`}
      >
        <option value="">Select a language to add</option>

        {withOther(LANGUAGES)
          .filter((language) => !selected.includes(language))
          .map((language) => (
            <option key={language} value={language}>
              {language}
            </option>
          ))}
      </select>

      {/* Selected languages */}

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Selected languages">
          {selected.map((language) => (
            <span
              key={language}
              className="
                inline-flex min-w-0 max-w-full
                items-center gap-1
                rounded-full bg-primary
                px-3 py-1.5 text-xs
                font-semibold text-white
              "
            >
              <span className="min-w-0 wrap-break-word">
                {language === OTHER
                  ? values.languagesOther?.trim() || OTHER
                  : language}
              </span>

              <button
                type="button"
                onClick={() => removeLanguage(language)}
                aria-label={`Remove ${language}`}
                className="
                  inline-flex size-5 shrink-0
                  items-center justify-center
                  rounded-full hover:bg-white/20
                  focus-visible:outline-accent
                "
              >
                <X size={13} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Other language input */}

      {selected.includes(OTHER) && (
        <Field
          name="languagesOther"
          label="Specify other language(s)"
          placeholder="Enter additional languages"
          maxLength={150}
        />
      )}

      <p className="text-xs text-text-muted">
        Choose as many languages as you speak.
      </p>
    </div>
  );
}

// ==========================================
// Birth time field
// ==========================================

function BirthTimeField({ unknownTime }) {
  const { values, errors, onChange } = useBiodataForm();

  const error = errors.timeOfBirth;

  return (
    <div className="min-w-0 space-y-1.5">
      <label
        htmlFor="biodata-timeOfBirth"
        className="block text-sm font-semibold text-primary"
      >
        Time of birth <span aria-hidden="true">*</span>
      </label>

      <input
        id="biodata-timeOfBirth"
        name="timeOfBirth"
        type="time"
        value={unknownTime ? "" : (values.timeOfBirth ?? "")}
        disabled={unknownTime}
        required={!unknownTime}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "biodata-timeOfBirth-error" : undefined}
        onChange={(event) => onChange("timeOfBirth", event.target.value)}
        className={`${selectClass} ${
          error ? "border-red-600" : "border-border-light"
        }`}
      />

      {error && (
        <p id="biodata-timeOfBirth-error" className="text-xs text-red-700">
          {error}
        </p>
      )}

      <label className="flex items-center gap-2 text-xs text-text-muted">
        <input
          type="checkbox"
          checked={unknownTime}
          onChange={(event) =>
            onChange("timeOfBirth", event.target.checked ? "unknown" : "")
          }
          className="size-4 accent-primary"
        />
        Time of birth not known
      </label>
    </div>
  );
}

// ==========================================
// Personal Details main component
// ==========================================

export default function PersonalDetails() {
  const { values, onChange } = useBiodataForm();

  const unknownTime = values.timeOfBirth === "unknown";

  // ========================================
  // State and district dependency
  // ========================================

  const selectedState = values.nativeState ?? "";

  const districts = getDistrictOptions(selectedState);

  function handleStateChange() {
    onChange("nativeDistrict", "");
    onChange("nativeDistrictOther", "");
  }

  return (
    <div className="space-y-8">
      {/* =====================================
          Basic information
          ===================================== */}

      <section>
        <GroupTitle>Basic information</GroupTitle>

        <FormGrid>
          <SelectWithOther
            name="profileFor"
            label="Profile created by"
            required
            options={PROFILE_CREATORS}
            otherLabel="Specify profile creator"
          />

          <Field
            name="fullName"
            label="Full name"
            required
            placeholder="Enter full name"
            maxLength={100}
            autoComplete="name"
          />

          <Field
            name="dateOfBirth"
            label="Date of birth"
            required
            type="date"
            max={getAdultDateLimit()}
            autoComplete="bday"
          />

          <BirthTimeField unknownTime={unknownTime} />

          <Field
            name="placeOfBirth"
            label="Place of birth"
            required
            placeholder="City / town / village"
            maxLength={120}
          />

          <Choices
            name="gender"
            label="Gender"
            required
            options={["Female (Bride)", "Male (Groom)", "Other"]}
          />

          <SelectWithOther
            name="caste"
            label="Caste"
            required
            options={CASTES}
            otherLabel="Specify your caste"
          />

          <Field
            name="subCommunity"
            label="Sub-caste"
            placeholder="Enter your sub-caste"
            maxLength={100}
            hint="Use the name of your sub-caste."
          />

          <SelectWithOther
            name="maritalStatus"
            label="Marital status"
            required
            options={MARITAL_STATUSES}
          />

          <SelectWithOther
            name="height"
            label="Height"
            required
            options={HEIGHTS}
            otherLabel="Specify height (ft/in or cm)"
          />

          {/* Weight and Unit use equal-width
              columns from the parent FormGrid. */}

          <Field
            name="weight"
            label="Weight (optional)"
            type="number"
            min="0.1"
            step="0.1"
            placeholder="Enter weight"
          />

          <SelectWithOther
            name="weightUnit"
            label="Unit"
            required={values.weight !== ""}
            options={["kg", "lb"]}
            otherLabel="Specify unit"
          />

          {/* Physical status occupies full width */}

          <Choices
            name="physicalStatus"
            label="Physical status"
            required
            options={PHYSICAL_STATUSES}
            wide
          />

          {/* Mother tongue and Languages known
              share the same equal-width row. */}

          <SelectWithOther
            name="motherTongue"
            label="Mother tongue"
            required
            options={LANGUAGES}
            otherLabel="Specify mother tongue"
          />

          <LanguagesDropdown />
        </FormGrid>
      </section>

      {/* =====================================
          Heritage and horoscope
          ===================================== */}

      <section>
        <GroupTitle>Heritage & horoscope (optional)</GroupTitle>

        <FormGrid>
          <Field
            name="gotra"
            label="Gotra / Gothra"
            placeholder="Enter Gotra"
            maxLength={100}
          />

          <Field
            name="kuladevaru"
            label="Kuladevaru"
            placeholder="Enter family deity"
            maxLength={100}
          />

          <SelectWithOther
            name="nakshatra"
            label="Star / Nakshatra"
            options={NAKSHATRAS}
            otherLabel="Specify Nakshatra"
          />

          <SelectWithOther
            name="rashi"
            label="Rashi / Raasi"
            options={RASHIS}
            otherLabel="Specify Rashi"
          />

          <Choices
            name="kujaDosham"
            label="Kuja Dosham"
            options={KUJA_DOSHAM_OPTIONS}
          />
        </FormGrid>
      </section>

      {/* =====================================
          Lifestyle information
          ===================================== */}

      <section>
        <GroupTitle>Lifestyle (optional)</GroupTitle>

        <FormGrid>
          <Choices
            name="eatingHabits"
            label="Eating habits"
            options={EATING_HABITS}
            wide
          />

          <Choices
            name="smokingHabits"
            label="Smoking habits"
            options={SMOKING_HABITS}
            wide
          />

          <Choices
            name="drinkingHabits"
            label="Drinking habits"
            options={DRINKING_HABITS}
            wide
          />
        </FormGrid>
      </section>

      {/* =====================================
          Location and contact information
          ===================================== */}

      <section>
        <GroupTitle>Location & contact</GroupTitle>

        <FormGrid>
          <SelectWithOther
            name="nativeState"
            label="Native state / union territory"
            required
            options={INDIA_STATES}
            placeholder="Select state / UT"
            otherLabel="Specify state / territory"
            onSelectionChange={handleStateChange}
          />

          <SelectWithOther
            name="nativeDistrict"
            label="Native district"
            required
            options={districts}
            disabled={!selectedState}
            placeholder={
              selectedState ? "Select district" : "Select state first"
            }
            otherLabel="Specify district"
          />

          <Field
            name="currentCity"
            label="Current city"
            required
            placeholder="City, state"
            maxLength={120}
            autoComplete="address-level2"
          />

          <ContactVerificationField
            name="mobile"
            label="Mobile / WhatsApp (+91)"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            placeholder="10-digit mobile number"
          />

          <ContactVerificationField
            name="email"
            label="Email address"
            type="email"
            autoComplete="email"
            maxLength={254}
            placeholder="name@example.com"
          />

          <Field
            name="aboutMe"
            label="About me"
            required
            wide
            rows={5}
            maxLength={1500}
            hint="Minimum 50 characters."
            placeholder={
              "Tell us about your personality, " +
              "interests, values and aspirations."
            }
          />
        </FormGrid>
      </section>
    </div>
  );
}
