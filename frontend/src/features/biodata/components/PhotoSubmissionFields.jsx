import { useRef, useState } from "react";

import { ImagePlus, Star, Trash2, Eye, EyeOff, Info } from "lucide-react";

import { FormGrid, GroupTitle } from "./Fields.jsx";

import {
  MAX_PROFILE_PHOTOS,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
} from "../biodataValidation.js";

// ==========================================
// Profile photo selection
// ==========================================

export function ProfilePhotos({
  photos,
  primaryPhotoId,
  error,
  onAddPhoto,
  onRemovePhoto,
  onPrimaryPhotoChange,
}) {
  const fileInputRef = useRef(null);

  const canAddPhoto = photos.length < MAX_PROFILE_PHOTOS;

  function openFilePicker() {
    if (canAddPhoto) {
      fileInputRef.current?.click();
    }
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];

    if (file && canAddPhoto) {
      onAddPhoto(file);
    }

    // Allow the same file to be selected
    // again after deleting it.

    event.target.value = "";
  }

  return (
    <section
      id="biodata-photo"
      tabIndex={-1}
      className="space-y-4 outline-none"
    >
      <div>
        <GroupTitle>
          Profile photos <span className="text-primary">*</span>
        </GroupTitle>

        <p className="text-xs text-text-muted">
          Minimum 1 photo, maximum 3 photos.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span aria-live="polite" className="text-sm font-bold text-primary">
            {photos.length} / {MAX_PROFILE_PHOTOS} photos selected
          </span>

          <span className="flex items-center gap-1 text-xs text-text-muted">
            <Star size={14} className="fill-accent text-accent" />
            Select a star to make primary
          </span>
        </div>
      </div>

      {/* One file input for the next available slot */}

      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        onChange={handleFileChange}
        disabled={!canAddPhoto}
        hidden
      />

      {/* Uploaded photos and next upload card */}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((photo, index) => {
          const isPrimary = photo.id === primaryPhotoId;

          return (
            <div
              key={photo.id}
              className={`
                overflow-hidden rounded-xl
                border-2 bg-white
                ${isPrimary ? "border-accent" : "border-border-light"}
              `}
            >
              {/* Photo preview */}

              <div className="relative aspect-square overflow-hidden bg-cream">
                <img
                  src={photo.url}
                  alt={`Profile photo ${index + 1}`}
                  className="
                    h-full w-full
                    object-cover
                  "
                />

                {isPrimary && (
                  <span
                    className="
                      absolute left-2 top-2
                      inline-flex items-center gap-1
                      rounded-full bg-accent
                      px-2 py-1 text-[10px]
                      font-bold text-primary-dark
                      shadow-sm
                    "
                  >
                    <Star size={11} fill="currentColor" />
                    Primary
                  </span>
                )}
              </div>

              {/* Photo action buttons */}

              <div className="flex items-center justify-between gap-1 border-t border-border-light bg-cream/70 p-2">
                <button
                  type="button"
                  onClick={() => onPrimaryPhotoChange(photo.id)}
                  aria-pressed={isPrimary}
                  aria-label={`Make photo ${index + 1} primary`}
                  title={isPrimary ? "Primary photo" : "Make primary"}
                  className={`
                    inline-flex items-center
                    gap-1 rounded-lg p-2
                    text-xs font-semibold
                    transition-colors
                    focus-visible:outline-accent
                    ${
                      isPrimary
                        ? "bg-accent/30 text-primary"
                        : "text-primary hover:bg-primary-light"
                    }
                  `}
                >
                  <Star
                    size={16}
                    className={isPrimary ? "fill-accent text-primary" : ""}
                  />

                  <span className="hidden sm:inline">
                    {isPrimary ? "Primary" : "Make primary"}
                  </span>
                </button>

                <button
                  type="button"
                  title="Delete photo"
                  aria-label={`Delete photo ${index + 1}`}
                  onClick={() => onRemovePhoto(photo.id)}
                  className="
                    flex size-8 items-center
                    justify-center rounded-lg
                    bg-red-50 text-red-600
                    transition-colors
                    hover:bg-red-600
                    hover:text-white
                    focus-visible:outline-accent
                  "
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          );
        })}

        {/* Only the next available upload is shown */}

        {canAddPhoto && (
          <button
            type="button"
            onClick={openFilePicker}
            aria-describedby={
              error ? "biodata-photo-error" : "biodata-photo-hint"
            }
            className={`
              flex aspect-square
              flex-col items-center justify-center
              gap-2 rounded-xl border-2
              border-dashed bg-cream/60
              p-3 text-primary
              transition-all
              hover:border-primary
              hover:bg-primary-light
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-accent
              ${error ? "border-red-600" : "border-accent/60"}
            `}
          >
            <div
              className="
                flex size-12 items-center
                justify-center rounded-full
                bg-primary-light
              "
            >
              <ImagePlus size={25} />
            </div>

            <span className="text-sm font-semibold">
              Add photo {photos.length + 1}
            </span>

            <span className="text-xs text-text-muted">
              {photos.length === 0 ? "Required" : "Optional"}
            </span>
          </button>
        )}
      </div>

      {/* Supported file formats */}

      <div
        id="biodata-photo-hint"
        className="flex items-center gap-2 text-xs text-text-muted"
      >
        <Info size={15} className="shrink-0 text-accent" />

        <span>JPG, JPEG or PNG only. Maximum 5 MB per photo.</span>
      </div>

      {/* Validation error */}

      {error && (
        <p
          id="biodata-photo-error"
          role="alert"
          className="text-xs font-medium text-red-700"
        >
          {error}
        </p>
      )}
    </section>
  );
}

// ==========================================
// Reusable password input
// ==========================================

function PasswordInput({ name, label, value, placeholder, error, onChange }) {
  const [showPassword, setShowPassword] = useState(false);

  const fieldId = `biodata-${name}`;

  return (
    <div className="min-w-0 space-y-1.5">
      <label
        htmlFor={fieldId}
        className="block text-sm font-semibold text-primary"
      >
        {label}
        <span className="ml-1">*</span>
      </label>

      <div className="relative">
        <input
          id={fieldId}
          name={name}
          type={showPassword ? "text" : "password"}
          value={value}
          placeholder={placeholder}
          required
          maxLength={MAX_PASSWORD_LENGTH}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          onChange={(event) => onChange(name, event.target.value)}
          className={`
            w-full min-w-0
            rounded-xl border
            bg-white px-3.5 py-3 pr-11
            text-sm text-text-main
            outline-none
            transition-colors
            placeholder:text-text-muted/80
            focus:border-accent
            focus:ring-2
            focus:ring-primary/20
            focus:bg-cream/60
            ${error ? "border-red-600" : "border-border-light"}
          `}
        />

        <button
          type="button"
          onClick={() => setShowPassword((previous) => !previous)}
          aria-label={`${showPassword ? "Hide" : "Show"} ${label.toLowerCase()}`}
          className="
            absolute right-3 top-1/2
            -translate-y-1/2
            rounded p-1 text-text-muted
            hover:text-primary
            focus-visible:outline-accent
          "
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>

      {error && (
        <p id={`${fieldId}-error`} className="text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

// ==========================================
// Password section
// ==========================================

export function PasswordFields({ credentials, errors, onChange }) {
  return (
    <section>
      <GroupTitle>Account details</GroupTitle>

      <FormGrid>
        <PasswordInput
          name="password"
          label="Create password"
          value={credentials.password}
          placeholder={`Minimum ${MIN_PASSWORD_LENGTH} characters`}
          error={errors.password}
          onChange={onChange}
        />

        <PasswordInput
          name="confirmPassword"
          label="Confirm password"
          value={credentials.confirmPassword}
          placeholder="Re-enter your password"
          error={errors.confirmPassword}
          onChange={onChange}
        />
      </FormGrid>

      <p className="mt-3 text-xs text-text-muted">
        Use a strong, unique password.
      </p>
    </section>
  );
}
