// Application Routes

export const ROUTES = {
  // Public Routes
  HOME: "/",
  LOGIN: "/login",

  // Protected Member Routes
  DASHBOARD: "/dashboard",
};

// Home Page Section IDs

export const SECTIONS = {
  HOME: "home",
  BIODATA: "create-biodata",
  ABOUT: "about",
  CONTACT: "contact",
};

// Public Navbar Navigation Links

export const NAVIGATION_LINKS = [
  {
    id: SECTIONS.HOME,
    label: "Home",
  },
  {
    id: SECTIONS.BIODATA,
    label: "Create Biodata",
  },
  {
    id: SECTIONS.ABOUT,
    label: "About",
  },
  {
    id: SECTIONS.CONTACT,
    label: "Contact",
  },
];
