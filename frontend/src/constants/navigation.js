export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  DASHBOARD: "/dashboard",
  BROWSE_PROFILES: "/dashboard/browse-profiles",
  MATCHES: "/dashboard/matches",
  FAVORITES: "/dashboard/favorites",
  INTERESTS: "/dashboard/interests",
  MEMBERSHIP: "/membership-plans",
  EDIT_BIODATA: "/dashboard/edit-biodata",
};

export const SECTIONS = {
  HOME: "home",
  BIODATA: "create-biodata",
  ABOUT: "about",
  CONTACT: "contact",
};

export const NAVIGATION_LINKS = [
  { id: SECTIONS.HOME, label: "Home" },
  { id: SECTIONS.BIODATA, label: "Create Biodata" },
  { id: SECTIONS.ABOUT, label: "About" },
  { id: SECTIONS.CONTACT, label: "Contact" },
];

export const MEMBER_NAVIGATION_LINKS = [
  { to: ROUTES.HOME, label: "Home", hash: `#${SECTIONS.HOME}` },
  { to: ROUTES.BROWSE_PROFILES, label: "Browse Profiles" },
  { to: ROUTES.DASHBOARD, label: "My Dashboard" },
  { to: ROUTES.MATCHES, label: "Matches" },
  { to: ROUTES.FAVORITES, label: "Favorites" },
  { to: ROUTES.INTERESTS, label: "Interests" },
  { to: ROUTES.MEMBERSHIP, label: "Membership Plans" },
];
