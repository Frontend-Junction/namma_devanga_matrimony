import { useState } from "react";
import { api } from "../../../../services/api";

import { Send, AlertCircle, ChevronDown } from "lucide-react";

import {
  INITIAL_CONTACT_FORM,
  ENQUIRY_TYPES,
  MAX_MESSAGE_LENGTH,
} from "../../../../constants/contact";

import { validateContactForm } from "../../../../utils/contactValidation";

const inputClass = `
  w-full rounded-xl border
  bg-white px-4 py-3
  text-sm text-gray-800
  outline-none
  placeholder:text-gray-400
  transition-all duration-200
  focus:border-primary
  focus:ring-2 focus:ring-primary/10
`;

const FormField = ({ label, name, required, error, children }) => {
  return (
    <div className="space-y-2">
      <label
        htmlFor={name}
        className="block text-sm font-semibold text-primary"
      >
        {label}

        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      {children}

      {error && (
        <p
          id={`${name}-error`}
          className="flex items-start gap-1 text-xs text-red-600"
          role="alert"
        >
          <AlertCircle size={14} className="shrink-0" />

          {error}
        </p>
      )}
    </div>
  );
};

const ContactForm = () => {
  const [formData, setFormData] = useState(INITIAL_CONTACT_FORM);

  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const getInputClass = (name) => {
    return `${inputClass} ${
      errors[name] ? "border-red-500" : "border-border-light"
    }`;
  };

  // Handle input changes

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    let updatedValue = type === "checkbox" ? checked : value;

    if (name === "mobile") {
      updatedValue = value.replace(/\D/g, "").slice(0, 10);
    }

    setFormData((previous) => ({
      ...previous,
      [name]: updatedValue,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
    }));

    setStatus("");
  };

  // Validate individual fields on blur

  const handleBlur = (event) => {
    const { name } = event.target;

    const validationErrors = validateContactForm(formData);

    setErrors((previous) => ({
      ...previous,
      [name]: validationErrors[name] || "",
    }));
  };

  // Handle form submission

  const handleSubmit = async (event) => {
    event.preventDefault();

    const validationErrors = validateContactForm(formData);

    setErrors(validationErrors);
    setStatus("");

    if (Object.keys(validationErrors).length > 0) {
      const firstInvalidField = Object.keys(validationErrors)[0];

      document.getElementById(firstInvalidField)?.focus();

      return;
    }

    if (busy) return;
    setBusy(true);
    try {
      const result = await api("/contact", {
        method: "POST",
        public: true,
        body: { ...formData, email: formData.email.trim() || null },
      });
      setStatus("Your enquiry was received. Reference: " + result.enquiryId);
      setFormData(INITIAL_CONTACT_FORM);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  };

  const getAccessibilityProps = (name) => ({
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  return (
    <div
      className="
        relative overflow-hidden
        rounded-3xl border border-accent/25
        bg-cream p-5
        shadow-xl shadow-primary/5
        sm:p-8
      "
    >
      {/* Gradient Top Line */}

      <div
        aria-hidden="true"
        className="
          absolute inset-x-0 top-0 h-1
          bg-linear-to-r
          from-primary to-accent
        "
      />

      {/* Form Heading */}

      <div className="flex items-center gap-3">
        <div
          className="
            flex size-12 items-center
            justify-center rounded-xl
            bg-primary-light text-primary
          "
        >
          <Send size={23} aria-hidden="true" />
        </div>

        <h3 className="text-xl font-bold text-primary sm:text-2xl">
          Send Us a Message
        </h3>
      </div>

      <p className="mt-4 text-sm leading-6 text-text-muted">
        Fill in your details and tell us how we can help you.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
        {/* Name and Mobile Number */}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <FormField
            label="Full Name"
            name="fullName"
            required
            error={errors.fullName}
          >
            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              placeholder="Enter your name"
              maxLength={100}
              value={formData.fullName}
              onChange={handleChange}
              onBlur={handleBlur}
              className={getInputClass("fullName")}
              required
              {...getAccessibilityProps("fullName")}
            />
          </FormField>

          <FormField
            label="Mobile / WhatsApp"
            name="mobile"
            required
            error={errors.mobile}
          >
            <div className="relative">
              <span
                className="
                  pointer-events-none absolute
                  inset-y-0 left-4 flex
                  items-center border-r
                  border-border-light pr-3
                  text-sm font-medium text-primary
                "
              >
                +91
              </span>

              <input
                id="mobile"
                name="mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="Mobile number"
                maxLength={10}
                value={formData.mobile}
                onChange={handleChange}
                onBlur={handleBlur}
                className={`${getInputClass("mobile")} pl-16`}
                required
                {...getAccessibilityProps("mobile")}
              />
            </div>
          </FormField>
        </div>

        {/* Email Address */}

        <FormField
          label="Email Address (Optional)"
          name="email"
          error={errors.email}
        >
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="Enter your email address"
            maxLength={254}
            value={formData.email}
            onChange={handleChange}
            onBlur={handleBlur}
            className={getInputClass("email")}
            {...getAccessibilityProps("email")}
          />
        </FormField>

        {/* Enquiry Type */}

        <FormField
          label="Enquiry Type"
          name="enquiryType"
          required
          error={errors.enquiryType}
        >
          <div className="relative">
            <select
              id="enquiryType"
              name="enquiryType"
              value={formData.enquiryType}
              onChange={handleChange}
              onBlur={handleBlur}
              className={`
                ${getInputClass("enquiryType")}
                cursor-pointer appearance-none pr-10
              `}
              required
              {...getAccessibilityProps("enquiryType")}
            >
              <option value="" disabled>
                Select enquiry type
              </option>

              {ENQUIRY_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <ChevronDown
              size={18}
              aria-hidden="true"
              className="
                pointer-events-none absolute
                top-1/2 right-4
                -translate-y-1/2 text-primary
              "
            />
          </div>
        </FormField>

        {/* Message */}

        <FormField
          label="Your Message"
          name="message"
          required
          error={errors.message}
        >
          <textarea
            id="message"
            name="message"
            rows={5}
            maxLength={MAX_MESSAGE_LENGTH}
            placeholder="Please describe your question or request..."
            value={formData.message}
            onChange={handleChange}
            onBlur={handleBlur}
            className={`
              ${getInputClass("message")}
              min-h-32 resize-y
            `}
            required
            {...getAccessibilityProps("message")}
            aria-describedby={
              errors.message ? "message-error message-count" : "message-count"
            }
          />

          <div
            id="message-count"
            className="text-right text-xs text-text-muted"
          >
            {formData.message.length} / {MAX_MESSAGE_LENGTH}
          </div>
        </FormField>

        {/* Contact Consent */}

        <div>
          <label
            htmlFor="consent"
            className="
              flex cursor-pointer
              items-start gap-3
            "
          >
            <input
              id="consent"
              name="consent"
              type="checkbox"
              checked={formData.consent}
              onChange={handleChange}
              required
              className="
                mt-1 size-4 shrink-0
                cursor-pointer accent-primary
              "
              {...getAccessibilityProps("consent")}
            />

            <span className="text-sm leading-6 text-text-muted">
              I agree to be contacted by Namma Devanga Matrimony regarding my
              enquiry.
              <span className="ml-1 text-red-500">*</span>
            </span>
          </label>

          {errors.consent && (
            <p
              id="consent-error"
              role="alert"
              className="mt-2 text-xs text-red-600"
            >
              {errors.consent}
            </p>
          )}
        </div>

        {/* Submit Button */}

        <button
          type="submit"
          disabled={busy}
          className="
            flex w-full items-center
            justify-center gap-2
            rounded-full bg-primary
            px-6 py-3.5
            font-semibold text-white
            shadow-md shadow-primary/10
            transition-all duration-300
            hover:-translate-y-0.5
            hover:bg-primary-dark
            hover:shadow-lg
            active:scale-[0.98]
            focus-visible:outline-2
            focus-visible:outline-offset-2
            focus-visible:outline-primary
            motion-reduce:transform-none
          "
        >
          <Send size={19} aria-hidden="true" />
          {busy ? "Sending…" : "Send Message"}
        </button>

        {/* Submission Status */}

        {status && (
          <div
            role="status"
            className="
              rounded-xl border border-accent/30
              bg-white p-4 text-sm
              leading-6 text-primary
            "
          >
            {status}
          </div>
        )}
      </form>
    </div>
  );
};

export default ContactForm;
