import { ENQUIRY_TYPES, MAX_MESSAGE_LENGTH } from "../constants/contact";

export const validateContactForm = (values) => {
  const errors = {};

  const fullName = values.fullName.trim();
  const mobile = values.mobile.trim();
  const email = values.email.trim();
  const message = values.message.trim();

  // Full name validation

  if (!fullName) {
    errors.fullName = "Full name is required.";
  } else if (fullName.length < 2) {
    errors.fullName = "Please enter at least 2 characters.";
  } else if (fullName.length > 100) {
    errors.fullName = "Full name cannot exceed 100 characters.";
  }

  // Indian mobile number validation

  if (!mobile) {
    errors.mobile = "Mobile number is required.";
  } else if (!/^[6-9]\d{9}$/.test(mobile)) {
    errors.mobile = "Please enter a valid 10-digit mobile number.";
  }

  // Email validation (optional)

  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    errors.email = "Please enter a valid email address.";
  }

  // Enquiry type validation

  const isValidEnquiry = ENQUIRY_TYPES.some(
    (item) => item.value === values.enquiryType,
  );

  if (!isValidEnquiry) {
    errors.enquiryType = "Please select an enquiry type.";
  }

  // Message validation

  if (!message) {
    errors.message = "Message is required.";
  } else if (message.length < 10) {
    errors.message = "Please enter at least 10 characters.";
  } else if (message.length > MAX_MESSAGE_LENGTH) {
    errors.message = `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`;
  }

  // Consent validation

  if (!values.consent) {
    errors.consent = "Please provide consent to continue.";
  }

  return errors;
};
