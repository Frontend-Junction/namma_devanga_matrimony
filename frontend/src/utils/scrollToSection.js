export const scrollToSection = (sectionId, { behavior = "smooth" } = {}) => {
  const section = document.getElementById(sectionId);

  if (!section) {
    return;
  }

  // Get the actual fixed navbar.

  const navbar = document.getElementById("main-navbar");

  const navbarHeight = navbar?.offsetHeight ?? 80;

  const sectionPosition = section.getBoundingClientRect().top + window.scrollY;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  window.scrollTo({
    top: Math.max(0, sectionPosition - navbarHeight),

    behavior: prefersReducedMotion ? "instant" : behavior,
  });
};
