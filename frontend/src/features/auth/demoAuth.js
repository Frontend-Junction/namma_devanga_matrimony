const SESSION_KEY = "namma_devanga_demo_session";

const DEMO_MEMBER = {
  id: "demo-member-1",
  fullName: "Demo Member",
  email: "demo@devanga.test",
  role: "member",
  approvalStatus: "Approved",
};

const DEMO_PASSWORD = "Demo@123";

export function signInDemo(email, password) {
  // Enable dummy login only during development
  if (!import.meta.env.DEV) {
    return null;
  }

  const isValid =
    email.trim().toLowerCase() === DEMO_MEMBER.email &&
    password === DEMO_PASSWORD;

  if (!isValid) {
    return null;
  }

  try {
    sessionStorage.setItem(SESSION_KEY, "authenticated");
  } catch {
    // Login can still work using Redux state
  }

  return { ...DEMO_MEMBER };
}

export function restoreDemoMember() {
  if (!import.meta.env.DEV) {
    return null;
  }

  try {
    const session = sessionStorage.getItem(SESSION_KEY);

    return session === "authenticated" ? { ...DEMO_MEMBER } : null;
  } catch {
    return null;
  }
}

export function clearDemoSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Redux logout will still clear authentication
  }
}
