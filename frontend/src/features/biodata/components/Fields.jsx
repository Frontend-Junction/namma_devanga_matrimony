import { Check } from "lucide-react";
import { useBiodataForm } from "../formContext.js";

// =====================================
// Common styles
// =====================================

const labelClass = "block text-sm font-semibold text-primary";

const baseField =
  "w-full min-w-0 rounded-xl border bg-white " +
  "px-3.5 py-3 text-sm text-text-main " +
  "placeholder:text-text-muted/80 " +
  "transition-colors outline-none " +
  "focus:border-accent focus:ring-2 " +
  "focus:ring-primary/20 focus:bg-cream/60 " +
  "disabled:cursor-not-allowed " +
  "disabled:bg-cream disabled:opacity-70 " +
  "motion-reduce:transition-none";

const errorId = (name) => `biodata-${name}-error`;

const fieldId = (name) => `biodata-${name}`;

// =====================================
// Reusable field label
// =====================================

function Label({ label, required }) {
  return (
    <>
      {label}

      {required && (
        <span className="ml-1 text-primary" aria-hidden="true">
          *
        </span>
      )}
    </>
  );
}

// =====================================
// Reusable validation error
// =====================================

function ErrorText({ name, error }) {
  return error ? (
    <p id={errorId(name)} className="text-xs font-medium text-red-700">
      {error}
    </p>
  ) : null;
}

// =====================================
// Common accessibility attributes
// =====================================

function fieldAttrs(name, error) {
  return {
    id: fieldId(name),
    name,

    "aria-invalid": Boolean(error),

    "aria-describedby": error ? errorId(name) : undefined,
  };
}

// =====================================
// Reusable input, select and textarea
// =====================================

export function Field({
  name,
  label,
  required = false,
  options,
  type = "text",
  placeholder,
  wide = false,
  hint,
  rows,
  min,
  max,
  step,
  maxLength,
  autoComplete,
  inputMode,
  disabled = false,
  onValueChange,
}) {
  const { values, errors, onChange } = useBiodataForm();

  const error = errors[name];

  const value = values[name] ?? "";

  // Update Redux and execute optional
  // dependent field change callback.

  function handleChange(event) {
    const newValue = event.target.value;

    onChange(name, newValue);

    onValueChange?.(newValue);
  }

  const common = {
    ...fieldAttrs(name, error),

    value,

    onChange: handleChange,

    required,

    disabled,

    className: `${baseField} ${
      error ? "border-red-600" : "border-border-light"
    }`,
  };

  const showCharacterCount = Boolean(rows && maxLength);

  const showHint = Boolean(hint || showCharacterCount);

  const describedBy =
    [error ? errorId(name) : "", showHint ? `${fieldId(name)}-hint` : ""]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className={`min-w-0 space-y-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      {/* Field label */}

      <label htmlFor={fieldId(name)} className={labelClass}>
        <Label label={label} required={required} />
      </label>

      {/* Dropdown field */}

      {options ? (
        <select {...common} aria-describedby={describedBy}>
          <option value="">{placeholder || "Select an option"}</option>

          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : rows ? (
        /* Textarea field */

        <textarea
          {...common}
          aria-describedby={describedBy}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          className={`${common.className} resize-y`}
        />
      ) : (
        /* Normal input field */

        <input
          {...common}
          aria-describedby={describedBy}
          type={type}
          placeholder={placeholder}
          min={min}
          max={max}
          step={step}
          maxLength={maxLength}
          autoComplete={autoComplete}
          inputMode={inputMode}
        />
      )}

      {/* Helper text and character count */}

      {showHint && (
        <div
          id={`${fieldId(name)}-hint`}
          className="
            flex flex-wrap
            justify-between gap-2
            text-xs text-text-muted
          "
        >
          {hint && <span>{hint}</span>}

          {showCharacterCount && (
            <span className="ml-auto">
              {String(value).length} / {maxLength}
            </span>
          )}
        </div>
      )}

      {/* Validation error */}

      <ErrorText name={name} error={error} />
    </div>
  );
}

// =====================================
// Reusable radio button choices
// =====================================

export function Choices({
  name,
  label,
  options,
  required = false,
  wide = false,
}) {
  const { values, errors, onChange } = useBiodataForm();

  const error = errors[name];

  return (
    <fieldset
      className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}
      aria-describedby={error ? errorId(name) : undefined}
    >
      <legend className={labelClass}>
        <Label label={label} required={required} />
      </legend>

      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option, index) => {
          const isSelected = values[name] === option;

          return (
            <label
              key={option}
              className={`
                flex cursor-pointer items-center
                gap-2 rounded-lg border
                px-3 py-2 text-sm
                transition-colors
                focus-within:ring-2
                focus-within:ring-primary/30
                ${
                  isSelected
                    ? "border-accent bg-primary-light font-semibold text-primary"
                    : "border-border-light bg-white text-text-main hover:border-accent"
                }
              `}
            >
              <input
                type="radio"
                id={index === 0 ? fieldId(name) : `${fieldId(name)}-${index}`}
                name={name}
                value={option}
                checked={isSelected}
                onChange={() => onChange(name, option)}
                required={required}
                aria-invalid={Boolean(error)}
                className="
                  size-4 shrink-0
                  accent-primary
                "
              />

              {option}
            </label>
          );
        })}
      </div>

      <ErrorText name={name} error={error} />
    </fieldset>
  );
}

// =====================================
// Reusable languages selection
// =====================================

export function LanguagesField({ options }) {
  const { values, onChange } = useBiodataForm();

  const selected = Array.isArray(values.languages) ? values.languages : [];

  function handleLanguageChange(option) {
    const isSelected = selected.includes(option);

    const updatedLanguages = isSelected
      ? selected.filter((item) => item !== option)
      : [...selected, option];

    onChange("languages", updatedLanguages);
  }

  return (
    <fieldset className="sm:col-span-2">
      <legend className={labelClass}>Languages known</legend>

      <p className="mt-1 text-xs text-text-muted">
        Select all languages you speak.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((option) => {
          const checked = selected.includes(option);

          return (
            <label
              key={option}
              className={`
                flex cursor-pointer items-center
                gap-1.5 rounded-full border
                px-3 py-1.5 text-xs
                transition-colors
                focus-within:ring-2
                focus-within:ring-primary/30
                ${
                  checked
                    ? "border-primary bg-primary text-white"
                    : "border-border-light bg-white hover:border-accent"
                }
              `}
            >
              <input
                type="checkbox"
                name="languages"
                checked={checked}
                value={option}
                className="sr-only"
                onChange={() => handleLanguageChange(option)}
              />

              {checked && <Check size={13} aria-hidden="true" />}

              {option}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

// =====================================
// Responsive form grid
// =====================================

export function FormGrid({ children }) {
  return (
    <div
      className="
        grid grid-cols-1
        gap-x-5 gap-y-5
        sm:grid-cols-2
      "
    >
      {children}
    </div>
  );
}

// =====================================
// Reusable section heading
// =====================================

export function GroupTitle({ children }) {
  return (
    <h4
      className="
        mb-4 border-b
        border-border-light pb-2.5
        text-base font-bold text-primary
      "
    >
      {children}
    </h4>
  );
}
