import { useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";

import { useBiodataForm } from "../formContext.js";

const inputClass =
  "w-full min-w-0 rounded-xl border bg-white px-3.5 py-3 text-sm text-text-main placeholder:text-text-muted/80 outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-primary/20 focus:bg-cream/60";

const buttonClass =
  "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-primary px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40";

export default function ContactVerificationField({
  name,
  label,
  type = "text",
  placeholder,
  inputMode,
  autoComplete,
  maxLength,
}) {
  const { values, errors, onChange } = useBiodataForm();

  const [showOtp, setShowOtp] = useState(false);

  const [otp, setOtp] = useState("");

  const [message, setMessage] = useState("");

  const value = values[name] ?? "";

  const error = errors[name];

  const fieldId = `biodata-${name}`;

  const isMobile = name === "mobile";

  // Validate format before enabling Send OTP

  const isValid = isMobile
    ? /^[6-9]\d{9}$/.test(value)
    : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  // Handle contact field changes

  const handleChange = (event) => {
    const nextValue = isMobile
      ? event.target.value.replace(/\D/g, "").slice(0, 10)
      : event.target.value;

    onChange(name, nextValue);

    setShowOtp(false);
    setOtp("");
    setMessage("");
  };

  // Display OTP section
  // Actual delivery will be implemented later

  const handleSendOtp = () => {
    if (!isValid) return;

    setShowOtp(true);
    setOtp("");

    setMessage("OTP delivery will be enabled after backend integration.");
  };

  // OTP verification placeholder

  const handleVerifyOtp = () => {
    if (otp.length !== 6) return;

    setMessage("OTP verification is not connected yet.");
  };

  return (
    <div className="min-w-0 space-y-2">
      {/* Label and Verification Status */}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={fieldId} className="text-sm font-semibold text-primary">
          {label}
          <span className="ml-1">*</span>
        </label>

        <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-cream px-2 py-1 text-[10px] font-semibold text-primary">
          <ShieldAlert size={12} aria-hidden="true" />
          Not verified
        </span>
      </div>

      {/* Contact Input and Send OTP */}

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={fieldId}
          name={name}
          type={type}
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          inputMode={inputMode}
          autoComplete={autoComplete}
          maxLength={maxLength}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          className={`${inputClass} flex-1 ${
            error ? "border-red-600" : "border-border-light"
          }`}
        />

        <button
          type="button"
          disabled={!isValid}
          onClick={handleSendOtp}
          className={buttonClass}
        >
          Send OTP
        </button>
      </div>

      {/* Contact Field Validation Error */}

      {error && (
        <p id={`${fieldId}-error`} className="text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {/* OTP Verification Section */}

      {showOtp && (
        <div className="space-y-3 rounded-xl border border-accent/40 bg-cream/70 p-3">
          <label
            htmlFor={`${fieldId}-otp`}
            className="block text-xs font-semibold text-primary"
          >
            Enter verification code
          </label>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id={`${fieldId}-otp`}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="Enter 6-digit OTP"
              className={`${inputClass} flex-1 border-border-light tracking-wider`}
            />

            <button
              type="button"
              disabled={otp.length !== 6}
              onClick={handleVerifyOtp}
              className={`${buttonClass} gap-1.5`}
            >
              <ShieldCheck size={15} aria-hidden="true" />
              Verify OTP
            </button>
          </div>

          {message && (
            <p role="status" className="text-xs leading-5 text-text-muted">
              {message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
