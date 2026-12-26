import { Pencil, ShieldCheck } from "lucide-react";

import { ProfilePhotos, PasswordFields } from "./PhotoSubmissionFields.jsx";

import { GroupTitle } from "./Fields.jsx";

import { useBiodataForm } from "../formContext.js";

import { getAge } from "../biodataValidation.js";

// ==========================================
// Review field configuration
// ==========================================

const reviewGroups = [
  {
    title: "Personal & contact",
    fields: {
      profileFor: "Profile created by",
      fullName: "Full name",
      dateOfBirth: "Date of birth",
      timeOfBirth: "Time of birth",
      placeOfBirth: "Place of birth",
      gender: "Gender",
      caste: "Caste",
      subCommunity: "Sub-caste",
      maritalStatus: "Marital status",
      height: "Height",
      weight: "Weight",
      physicalStatus: "Physical status",
      motherTongue: "Mother tongue",
      languages: "Languages known",
      gotra: "Gotra",
      kuladevaru: "Kuladevaru",
      nakshatra: "Nakshatra",
      rashi: "Rashi",
      kujaDosham: "Kuja Dosham",
      eatingHabits: "Eating habits",
      smokingHabits: "Smoking habits",
      drinkingHabits: "Drinking habits",
      nativeState: "Native state / UT",
      nativeDistrict: "Native district",
      currentCity: "Current city",
      mobile: "Mobile",
      email: "Email",
      aboutMe: "About me",
    },
  },
  {
    title: "Education & career",
    fields: {
      education: "Highest qualification",
      course: "Course / Specialisation",
      institution: "College / University",
      employmentStatus: "Employment status",
      occupation: "Occupation",
      employer: "Company / Business",
      workLocation: "Work location",
      annualIncome: "Annual income",
    },
  },
  {
    title: "Family",
    fields: {
      fatherName: "Father's name",
      fatherOccupation: "Father's occupation",
      fatherBedagu: "Father's Bedagu",
      motherName: "Mother's name",
      motherOccupation: "Mother's occupation",
      motherBedagu: "Mother's Bedagu",
      familyType: "Family type",
      familyLocation: "Family location",
      brothersCount: "Number of brothers",
      sistersCount: "Number of sisters",
      marriedBrothersCount: "Married brothers",
      marriedSistersCount: "Married sisters",
      familyAbout: "About family",
    },
  },
  {
    title: "Partner preferences",
    fields: {
      partnerMaritalStatus: "Marital status",
      partnerAgeMin: "Minimum age",
      partnerAgeMax: "Maximum age",
      partnerHeightMin: "Minimum height",
      partnerHeightMax: "Maximum height",
      partnerMotherTongue: "Mother tongue",
      partnerPhysicalStatus: "Physical status",
      partnerCaste: "Caste",
      partnerSubCommunity: "Sub-caste",

      partnerEatingHabits: "Eating habits",
      partnerDrinkingHabits: "Drinking habits",
      partnerSmokingHabits: "Smoking habits",

      partnerNakshatra: "Nakshatra",
      partnerKujaDosham: "Kuja Dosham",

      partnerQualifications: "Qualifications",
      partnerCourses: "Courses / Specialisations",
      partnerEducation: "Additional education preference",
      partnerEmploymentStatus: "Employment status",
      partnerEmployedIn: "Employed in",
      partnerOccupation: "Occupation",
      partnerAnnualIncome: "Annual income",

      partnerState: "Preferred state / UT",
      partnerDistrict: "Preferred district",
      partnerLocation: "Preferred city / town",
      partnerCitizenship: "Citizenship",

      partnerExpectations: "Partner expectations",
    },
  },
];

// ==========================================
// Format review values
// ==========================================

function displayValue(name, values) {
  const value = values[name];

  if (Array.isArray(value)) {
    return value
      .map((item) =>
        item === "Other" ? values[`${name}Other`]?.trim() || "Other" : item,
      )
      .join(", ");
  }

  if (value === "" || value === undefined || value === null) {
    return "";
  }

  if (value === "Other") {
    return values[`${name}Other`]?.trim() || "Other";
  }

  if (name === "weight") {
    const unit =
      values.weightUnit === "Other"
        ? values.weightUnitOther
        : values.weightUnit;

    return `${value} ${unit || ""}`.trim();
  }

  if (name === "mobile") {
    return `+91 ${value}`;
  }

  if (name === "timeOfBirth" && value === "unknown") {
    return "Not known";
  }

  if (name === "partnerAgeMin" || name === "partnerAgeMax") {
    return `${value} years`;
  }

  return String(value);
}

// ==========================================
// Photo review main component
// ==========================================

export default function PhotoReview({
  photos,
  primaryPhotoId,
  photoError,
  credentials,
  onAddPhoto,
  onRemovePhoto,
  onPrimaryPhotoChange,
  onCredentialChange,
  onEdit,
}) {
  const { values, errors, onChange } = useBiodataForm();

  const age = getAge(values.dateOfBirth);

  const primaryPhoto = photos.find((photo) => photo.id === primaryPhotoId);

  return (
    <div className="space-y-8">
      {/* =====================================
          Profile photos
          ===================================== */}

      <ProfilePhotos
        photos={photos}
        primaryPhotoId={primaryPhotoId}
        error={errors.photo || photoError}
        onAddPhoto={onAddPhoto}
        onRemovePhoto={onRemovePhoto}
        onPrimaryPhotoChange={onPrimaryPhotoChange}
      />

      {/* =====================================
          Password fields
          ===================================== */}

      <PasswordFields
        credentials={credentials}
        errors={errors}
        onChange={onCredentialChange}
      />

      {/* =====================================
          Review biodata
          ===================================== */}

      <section>
        <GroupTitle>Review your biodata</GroupTitle>

        {/* Profile summary */}

        <div
          className="
            flex items-center gap-4
            rounded-xl bg-primary
            px-4 py-4 text-white
          "
        >
          {primaryPhoto && (
            <img
              src={primaryPhoto.url}
              alt="Primary profile photo"
              className="
                size-16 shrink-0
                rounded-lg border-2
                border-accent object-cover
              "
            />
          )}

          <div className="min-w-0">
            <p className="text-lg font-bold wrap-break-word">
              {values.fullName || "Your name"}
            </p>

            <p className="mt-1 text-sm text-white/85">
              {[
                age !== null ? `${age} years` : "",

                displayValue("height", values),

                values.currentCity,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        {/* Review accordions */}

        <div className="mt-4 space-y-3">
          {reviewGroups.map((group, index) => (
            <details
              key={group.title}
              className="
                rounded-xl border
                border-border-light
                bg-white p-4
              "
            >
              <summary
                className="
                  cursor-pointer
                  font-semibold text-primary
                "
              >
                {group.title}
              </summary>

              <dl
                className="
                  mt-4 grid grid-cols-1
                  gap-4 sm:grid-cols-2
                "
              >
                {Object.entries(group.fields).map(([name, label]) => {
                  const value = displayValue(name, values);

                  if (value === "") {
                    return null;
                  }

                  return (
                    <div key={name} className="min-w-0">
                      <dt className="text-xs text-text-muted">{label}</dt>

                      <dd
                        className="
                            mt-1 wrap-break-word
                            whitespace-pre-wrap
                            text-sm text-text-main
                          "
                      >
                        {value}
                      </dd>
                    </div>
                  );
                })}
              </dl>

              <button
                type="button"
                onClick={() => onEdit(index)}
                className="
                  mt-4 inline-flex
                  items-center gap-2
                  text-sm font-semibold
                  text-primary hover:underline
                "
              >
                <Pencil size={15} />
                Edit {group.title.toLowerCase()}
              </button>
            </details>
          ))}
        </div>
      </section>

      {/* =====================================
          Declaration and consent
          ===================================== */}

      <section
        className="
          space-y-4 rounded-xl
          border border-accent/40
          bg-cream p-4 sm:p-5
        "
      >
        <div className="flex items-center gap-2 font-bold text-primary">
          <ShieldCheck size={20} />
          Declaration & consent
        </div>

        <p className="text-sm leading-6 text-text-main">
          I confirm that the information provided is accurate and that I have
          permission to create this biodata. I understand that my profile
          requires administrator review before it is made visible.
        </p>

        <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-primary">
          <input
            id="biodata-consent"
            name="consent"
            type="checkbox"
            required
            checked={Boolean(values.consent)}
            onChange={(event) => onChange("consent", event.target.checked)}
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={
              errors.consent ? "biodata-consent-error" : undefined
            }
            className="
              mt-1 size-4 shrink-0
              accent-primary
              focus-visible:outline-accent
            "
          />

          <span className="font-semibold">
            I agree to the Terms of Service and Privacy Policy and confirm the
            above declaration.
            <span className="ml-1">*</span>
          </span>
        </label>

        {errors.consent && (
          <p id="biodata-consent-error" className="text-xs text-red-700">
            {errors.consent}
          </p>
        )}
      </section>
    </div>
  );
}
