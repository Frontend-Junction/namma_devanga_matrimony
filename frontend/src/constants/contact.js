export const CONTACT_DETAILS = {
  whatsapp: import.meta.env.VITE_CONTACT_WHATSAPP || "",
  phone: import.meta.env.VITE_CONTACT_PHONE || "",
  email: import.meta.env.VITE_CONTACT_EMAIL || "",
  location: "India",
};

export const ENQUIRY_TYPES = [
  {
    value: "registration",
    label: "Registration Assistance",
  },
  {
    value: "biodata",
    label: "Biodata Creation",
  },
  {
    value: "profile",
    label: "Profile Related Enquiry",
  },
  {
    value: "verification",
    label: "Profile Verification",
  },
  {
    value: "login",
    label: "Login / Account Assistance",
  },
  {
    value: "technical",
    label: "Technical Support",
  },
  {
    value: "feedback",
    label: "Feedback & Suggestions",
  },
  {
    value: "other",
    label: "Other Enquiry",
  },
];

export const INITIAL_CONTACT_FORM = {
  fullName: "",
  mobile: "",
  email: "",
  enquiryType: "",
  message: "",
  consent: false,
};

export const MAX_MESSAGE_LENGTH = 1000;
