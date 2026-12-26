import { X } from "lucide-react";
import { Field } from "./Fields.jsx";
import { useBiodataForm } from "../formContext.js";

const OTHER = "Other";

function prepareOptions(options, allowOther) {
  const uniqueOptions = [
    ...new Set(
      options.filter(
        (option) => option && option !== "Any" && option !== OTHER,
      ),
    ),
  ];

  return allowOther ? [...uniqueOptions, OTHER] : uniqueOptions;
}

// =====================================
// Single-selection dropdown
// =====================================

export function PreferenceSelect({
  name,
  label,
  options = [],
  placeholder = "Any",
  otherPlaceholder,
  allowOther = true,
  disabled = false,
  wide = false,
  onSelectionChange,
  onOtherValueChange,
}) {
  const { values, onChange } = useBiodataForm();

  const otherName = `${name}Other`;

  const dropdownOptions = prepareOptions(options, allowOther);

  function handleSelection(value) {
    if (value !== OTHER && allowOther) {
      onChange(otherName, "");
    }

    onSelectionChange?.(value);
  }

  return (
    <div className={`min-w-0 space-y-2 ${wide ? "sm:col-span-2" : ""}`}>
      <Field
        name={name}
        label={label}
        options={dropdownOptions}
        placeholder={placeholder}
        disabled={disabled}
        onValueChange={handleSelection}
      />

      {allowOther && values[name] === OTHER && !disabled && (
        <Field
          name={otherName}
          label={`Specify ${label.toLowerCase()}`}
          placeholder={
            otherPlaceholder || `Enter preferred ${label.toLowerCase()}`
          }
          maxLength={150}
          onValueChange={onOtherValueChange}
        />
      )}
    </div>
  );
}

// =====================================
// Multiple-selection dropdown
// =====================================

export function PreferenceMultiSelect({
  name,
  label,
  options = [],
  placeholder = "Select options",
  otherPlaceholder,
  allowOther = true,
  disabled = false,
  wide = false,
  onSelectionChange,
}) {
  const { values, errors, onChange } = useBiodataForm();

  const selected = Array.isArray(values[name]) ? values[name] : [];

  const otherName = `${name}Other`;
  const error = errors[name];

  const availableOptions = prepareOptions(options, allowOther).filter(
    (option) => !selected.includes(option),
  );

  function updateSelection(nextValues) {
    onChange(name, nextValues);

    if (allowOther && !nextValues.includes(OTHER)) {
      onChange(otherName, "");
    }

    onSelectionChange?.(nextValues);
  }

  function addOption(event) {
    const value = event.target.value;

    if (value && !selected.includes(value)) {
      updateSelection([...selected, value]);
    }
  }

  function removeOption(value) {
    updateSelection(selected.filter((item) => item !== value));
  }

  return (
    <div className={`min-w-0 space-y-2 ${wide ? "sm:col-span-2" : ""}`}>
      <label
        htmlFor={`biodata-${name}`}
        className="
          block text-sm
          font-semibold text-primary
        "
      >
        {label}
      </label>

      <select
        id={`biodata-${name}`}
        name={name}
        value=""
        disabled={disabled}
        onChange={addOption}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `biodata-${name}-error` : undefined}
        className={`
          w-full min-w-0 rounded-xl
          border bg-white px-3.5 py-3
          text-sm text-text-main
          outline-none transition-colors
          focus:border-accent
          focus:ring-2 focus:ring-primary/20
          focus:bg-cream/60
          disabled:cursor-not-allowed
          disabled:bg-cream
          ${error ? "border-red-600" : "border-border-light"}
        `}
      >
        <option value="">{placeholder}</option>

        {availableOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map((option) => (
            <span
              key={option}
              className="
                inline-flex items-center
                gap-2 rounded-full
                bg-primary px-3 py-1.5
                text-xs font-medium text-white
              "
            >
              {option === OTHER ? values[otherName] || OTHER : option}

              <button
                type="button"
                disabled={disabled}
                onClick={() => removeOption(option)}
                aria-label={`Remove ${option}`}
                className="
                  rounded-full p-0.5
                  hover:bg-white/20
                  focus-visible:outline-accent
                "
              >
                <X size={13} />
              </button>
            </span>
          ))}

          <button
            type="button"
            disabled={disabled}
            onClick={() => updateSelection([])}
            className="
              px-2 text-xs font-medium
              text-primary underline
              underline-offset-2
            "
          >
            Clear all
          </button>
        </div>
      )}

      {allowOther && selected.includes(OTHER) && !disabled && (
        <Field
          name={otherName}
          label={`Specify other ${label.toLowerCase()}`}
          placeholder={otherPlaceholder || "Enter your preference"}
          maxLength={150}
        />
      )}

      {error && (
        <p id={`biodata-${name}-error`} className="text-xs text-red-700">
          {error}
        </p>
      )}

      <p className="text-xs text-text-muted">
        {selected.length > 0
          ? `${selected.length} selected`
          : "Any — no preference selected."}
      </p>
    </div>
  );
}
