import { useEffect, useState } from "react";

import { useDispatch, useSelector } from "react-redux";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  GraduationCap,
  HeartHandshake,
  ImagePlus,
  UserRound,
  UsersRound,
} from "lucide-react";

import { STEPS } from "./biodataOptions.js";

import {
  selectBiodataStep,
  selectBiodataValues,
  setStep,
  updateField,
  resetBiodata,
} from "./biodataSlice.js";

import {
  validateStep,
  findInvalidStep,
  validateProfilePhotos,
  validatePasswords,
} from "./biodataValidation.js";

import { clearBiodataDraft } from "./biodataDraft.js";

import { BiodataFormContext } from "./formContext.js";

import useBiodataPhotos from "./useBiodataPhotos.js";

import PersonalDetails from "./components/PersonalDetails.jsx";
import EducationDetails from "./components/EducationDetails.jsx";
import FamilyDetails from "./components/FamilyDetails.jsx";
import PartnerPreferences from "./components/PartnerPreferences.jsx";
import PhotoReview from "./components/PhotoReview.jsx";

// ==========================================
// Step icons
// ==========================================

const icons = [UserRound, GraduationCap, UsersRound, HeartHandshake, ImagePlus];

const initialCredentials = {
  password: "",
  confirmPassword: "",
};

// ==========================================
// Biodata wizard
// ==========================================

export default function BiodataWizard() {
  const dispatch = useDispatch();

  const values = useSelector(selectBiodataValues);

  const step = useSelector(selectBiodataStep);

  const [errors, setErrors] = useState({});

  const [focusTarget, setFocusTarget] = useState(null);

  const [finished, setFinished] = useState(false);

  // Passwords are stored only in
  // temporary React state.

  const [credentials, setCredentials] = useState(initialCredentials);

  // ========================================
  // Photo management
  // ========================================

  const {
    photos,
    primaryPhotoId,
    photoError,
    addPhoto,
    removePhoto,
    setPrimaryPhoto,
    clearPhotos,
    clearPhotoError,
  } = useBiodataPhotos();

  // ========================================
  // Focus invalid fields or step heading
  // ========================================

  useEffect(() => {
    if (!focusTarget) {
      return;
    }

    const element = document.getElementById(focusTarget.id);

    if (!element) {
      return;
    }

    element.focus({
      preventScroll: true,
    });

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    element.scrollIntoView({
      block: focusTarget.heading ? "start" : "center",

      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [focusTarget, step]);

  // ========================================
  // Clear individual validation errors
  // ========================================

  function clearFieldErrors(...fields) {
    setErrors((previous) => {
      const next = { ...previous };

      fields.forEach((field) => {
        delete next[field];
      });

      return next;
    });
  }

  // ========================================
  // Common Redux field change
  // ========================================

  function onChange(name, value) {
    dispatch(
      updateField({
        name,
        value,
      }),
    );

    clearFieldErrors(name);

    setFinished(false);
  }

  // ========================================
  // Password field change
  // ========================================

  function handleCredentialChange(name, value) {
    setCredentials((previous) => ({
      ...previous,
      [name]: value,
    }));

    clearFieldErrors("password", "confirmPassword");

    setFinished(false);
  }

  // ========================================
  // Add sequential photo
  // ========================================

  function handleAddPhoto(file) {
    addPhoto(file);

    clearFieldErrors("photo");

    setFinished(false);
  }

  // ========================================
  // Delete selected photo
  // ========================================

  function handleRemovePhoto(id) {
    removePhoto(id);

    clearFieldErrors("photo");

    setFinished(false);
  }

  // ========================================
  // Make photo primary
  // ========================================

  function handlePrimaryPhotoChange(id) {
    setPrimaryPhoto(id);

    clearFieldErrors("photo");

    setFinished(false);
  }

  // ========================================
  // Navigate between steps
  // ========================================

  function changeStep(target) {
    dispatch(setStep(target));

    setErrors({});

    setFinished(false);

    setFocusTarget({
      id: "biodata-step-heading",
      heading: true,
    });
  }

  // ========================================
  // Display validation errors
  // ========================================

  function showErrors(target, validationErrors) {
    dispatch(setStep(target));

    setErrors(validationErrors);

    setFinished(false);

    const firstInvalidField = Object.keys(validationErrors)[0];

    setFocusTarget({
      id: `biodata-${firstInvalidField}`,
    });
  }

  // ========================================
  // Handle Next / Finish biodata
  // ========================================

  function handleSubmit(event) {
    event.preventDefault();

    // Validate steps 1 to 4.

    if (step < STEPS.length - 1) {
      const validationErrors = validateStep(step, values);

      if (Object.keys(validationErrors).length > 0) {
        showErrors(step, validationErrors);

        return;
      }

      changeStep(step + 1);

      return;
    }

    // ======================================
    // Final submission validation
    // ======================================

    // Revalidate previously completed steps.

    const invalidStep = findInvalidStep(values);

    if (invalidStep && invalidStep.step < STEPS.length - 1) {
      showErrors(invalidStep.step, invalidStep.errors);

      return;
    }

    // Validate uploaded photos.

    const photoValidationError = validateProfilePhotos(photos, primaryPhotoId);

    // Validate passwords.

    const passwordErrors = validatePasswords(credentials);

    // Validate declaration and consent.

    const consentErrors = validateStep(STEPS.length - 1, values);

    // Combine all final step errors.

    const finalErrors = {
      ...(photoValidationError
        ? {
            photo: photoValidationError,
          }
        : {}),

      ...passwordErrors,

      ...consentErrors,
    };

    if (Object.keys(finalErrors).length > 0) {
      showErrors(STEPS.length - 1, finalErrors);

      return;
    }

    // ======================================
    // Future backend integration
    // ======================================

    // Later:
    // 1. Send biodata and photo files to API.
    // 2. Create user account on backend.
    // 3. Securely hash password on server.
    // 4. Save profile with pending review status.
    // 5. Clear draft only after API success.

    // Current frontend-only validation.

    setErrors({});

    clearPhotoError();

    clearBiodataDraft();

    // Remove temporary passwords after
    // completing this frontend demo.

    setCredentials(initialCredentials);

    setFinished(true);

    setFocusTarget({
      id: "biodata-finish-status",
    });
  }

  // ========================================
  // Clear complete form
  // ========================================

  function handleReset() {
    const confirmed = window.confirm(
      "Clear all biodata details and start again?",
    );

    if (!confirmed) {
      return;
    }

    dispatch(resetBiodata());

    clearPhotos();

    setCredentials(initialCredentials);

    changeStep(0);

    clearBiodataDraft();
  }

  // ========================================
  // Render wizard
  // ========================================

  return (
    <BiodataFormContext.Provider
      value={{
        values,
        errors,
        onChange,
      }}
    >
      <div
        className="
          overflow-hidden
          rounded-2xl border
          border-border-light
          bg-white shadow-xl
          shadow-primary/10
          sm:rounded-3xl
        "
      >
        {/* Top gradient */}

        <div
          className="
            h-1 bg-linear-to-r
            from-primary via-accent
            to-primary
          "
          aria-hidden="true"
        />

        {/* ===================================
            Step navigation
            =================================== */}

        <div
          className="
            border-b border-border-light
            bg-cream/80 px-4 py-4
            sm:px-8 sm:py-6
          "
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-primary">
              Step {step + 1} of {STEPS.length}
            </p>

            <button
              type="button"
              onClick={handleReset}
              className="
                text-xs font-semibold
                text-text-muted underline
                underline-offset-2
                hover:text-primary
              "
            >
              Clear form
            </button>
          </div>

          {/* Progress bar */}

          <div
            className="
              mt-3 h-1.5 overflow-hidden
              rounded-full bg-primary-light
            "
            role="progressbar"
            aria-label="Biodata form progress"
            aria-valuemin={0}
            aria-valuemax={STEPS.length}
            aria-valuenow={step + 1}
          >
            <div
              className="
                h-full rounded-full
                bg-linear-to-r
                from-primary to-accent
                transition-[width]
                duration-300
                motion-reduce:transition-none
              "
              style={{
                width: `${((step + 1) / STEPS.length) * 100}%`,
              }}
            />
          </div>

          {/* Step indicators */}

          <ol className="mt-5 grid grid-cols-5 gap-1 sm:gap-3">
            {STEPS.map((item, index) => {
              const Icon = icons[index];

              const active = step === index;

              const complete = index < step;

              return (
                <li key={item.title} className="min-w-0">
                  <button
                    type="button"
                    aria-current={active ? "step" : undefined}
                    disabled={index > step}
                    onClick={() => {
                      if (index < step) {
                        changeStep(index);
                      }
                    }}
                    className={`
                      flex w-full min-w-0
                      flex-col items-center
                      gap-2 rounded-xl
                      px-1 py-2 text-center
                      text-[10px] font-semibold
                      leading-tight
                      sm:px-2 sm:text-sm
                      ${
                        active
                          ? "bg-primary-light text-primary ring-1 ring-accent/60"
                          : complete
                            ? "text-primary hover:bg-white"
                            : "cursor-not-allowed text-text-muted"
                      }
                    `}
                  >
                    <span
                      className={`
                        flex size-8
                        items-center justify-center
                        rounded-full sm:size-10
                        ${
                          active
                            ? "bg-primary text-white"
                            : complete
                              ? "bg-accent text-primary-dark"
                              : "border border-border-light bg-white text-text-muted"
                        }
                      `}
                    >
                      {complete ? (
                        <Check size={16} aria-hidden="true" />
                      ) : (
                        <Icon size={17} aria-hidden="true" />
                      )}
                    </span>

                    <span>{item.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* ===================================
            Main form
            =================================== */}

        <form noValidate onSubmit={handleSubmit} className="min-w-0">
          <div className="px-4 py-6 sm:px-8 sm:py-8">
            {/* Step heading */}

            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h3
                id="biodata-step-heading"
                tabIndex={-1}
                className="
                  text-xl font-extrabold
                  text-primary outline-none
                  sm:text-2xl
                "
              >
                {STEPS[step].heading}
              </h3>

              <p className="text-xs text-text-muted">
                <span className="font-bold text-primary">*</span> Required
                fields
              </p>
            </div>

            {/* Validation summary */}

            {Object.keys(errors).length > 0 && (
              <div
                role="alert"
                className="
                  mb-5 rounded-xl
                  border border-red-200
                  bg-red-50 px-4 py-3
                  text-sm text-red-800
                "
              >
                Please correct the highlighted fields before continuing.
              </div>
            )}

            {/* Step 1 */}

            {step === 0 && <PersonalDetails />}

            {/* Step 2 */}

            {step === 1 && <EducationDetails />}

            {/* Step 3 */}

            {step === 2 && <FamilyDetails />}

            {/* Step 4 */}

            {step === 3 && <PartnerPreferences />}

            {/* Step 5 */}

            {step === 4 && (
              <PhotoReview
                photos={photos}
                primaryPhotoId={primaryPhotoId}
                photoError={photoError}
                credentials={credentials}
                onAddPhoto={handleAddPhoto}
                onRemovePhoto={handleRemovePhoto}
                onPrimaryPhotoChange={handlePrimaryPhotoChange}
                onCredentialChange={handleCredentialChange}
                onEdit={changeStep}
              />
            )}
            {/* Successful biodata submission */}

            {finished && (
              <div
                id="biodata-finish-status"
                role="status"
                tabIndex={-1}
                className="
                    mt-6 flex items-start gap-3
                    rounded-xl border
                    border-accent/60
                    bg-primary-light p-4
                    text-sm text-primary
                  "
              >
                <CheckCircle2
                  size={22}
                  className="shrink-0"
                  aria-hidden="true"
                />

                <div>
                  <p className="font-bold">Biodata submitted successfully!</p>

                  <p className="mt-1 leading-6">
                    Your biodata has been submitted for administrator review.
                    You will be notified once your details have been verified
                    and approved.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* ===================================
              Navigation buttons
              =================================== */}

          <div
            className="
              flex flex-wrap items-center
              justify-between gap-3
              border-t border-border-light
              bg-cream px-4 py-4
              sm:px-8 sm:py-5
            "
          >
            <button
              type="button"
              disabled={step === 0}
              onClick={() => changeStep(step - 1)}
              className="
                inline-flex items-center
                justify-center gap-2
                rounded-full border
                border-primary px-5 py-3
                text-sm font-semibold
                text-primary
                transition-colors
                hover:bg-primary-light
                disabled:cursor-not-allowed
                disabled:opacity-40
              "
            >
              <ArrowLeft size={17} aria-hidden="true" />
              Back
            </button>

            <button
              type="submit"
              disabled={finished}
              className="
                inline-flex items-center
                justify-center gap-2
                rounded-full bg-primary
                px-5 py-3 text-sm
                font-semibold text-white
                shadow-sm transition-colors
                hover:bg-primary-dark
                focus-visible:outline-accent
                disabled:cursor-not-allowed
                disabled:opacity-60
                sm:px-7
              "
            >
              {step === STEPS.length - 1
                ? finished
                  ? "Completed"
                  : "Finish biodata"
                : "Next"}

              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </BiodataFormContext.Provider>
  );
}
