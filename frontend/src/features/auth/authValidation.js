export function validateLogin(values) {
  const errors = {};

  const email = values.email?.trim() ?? "";

  const password = values.password ?? "";

  // Email validation

  if (!email) {
    errors.email = "Please enter your email address.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Please enter a valid email address.";
  }

  // Password validation

  if (!password) {
    errors.password = "Please enter your password.";
  }

  return errors;
}
