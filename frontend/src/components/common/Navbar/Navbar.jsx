import { useEffect } from "react";

import { NavLink, useLocation, useNavigate } from "react-router-dom";

import { HeartHandshake, UserRound, Menu, X, ArrowLeft } from "lucide-react";

import { useAppDispatch, useAppSelector } from "../../../hooks/useRedux";

import {
  toggleMobileMenu,
  closeMobileMenu,
  setActiveSection,
  selectIsMobileMenuOpen,
  selectActiveSection,
} from "../../../features/ui/uiSlice";

import {
  NAVIGATION_LINKS,
  ROUTES,
  SECTIONS,
} from "../../../constants/navigation";

import { scrollToSection } from "../../../utils/scrollToSection";

const Navbar = () => {
  const dispatch = useAppDispatch();

  const navigate = useNavigate();

  const location = useLocation();

  const activeSection = useAppSelector(selectActiveSection);

  const isMobileMenuOpen = useAppSelector(selectIsMobileMenuOpen);

  const isHomePage = location.pathname === ROUTES.HOME;

  const isLoginPage = location.pathname === ROUTES.LOGIN;

  // ==========================================
  // Handle hash-based section navigation
  // ==========================================

  const handleNavigation = (sectionId) => {
    dispatch(closeMobileMenu());

    dispatch(setActiveSection(sectionId));

    const hash = `#${encodeURIComponent(sectionId)}`;

    // Scroll again if already on the same hash.

    if (isHomePage && window.location.hash === hash) {
      scrollToSection(sectionId, { behavior: "instant" });

      return;
    }

    // useActiveSection handles scrolling
    // when the URL hash changes.

    navigate(
      {
        pathname: ROUTES.HOME,
        search: isHomePage ? location.search : "",
        hash,
      },
      {
        preventScrollReset: true,
      },
    );
  };

  // ==========================================
  // Close mobile menu on route changes
  // ==========================================

  useEffect(() => {
    dispatch(closeMobileMenu());
  }, [location.pathname, dispatch]);

  // ==========================================
  // Handle Escape key
  // ==========================================

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        dispatch(closeMobileMenu());
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [dispatch]);

  // ==========================================
  // Reset mobile menu on desktop
  // ==========================================

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 75rem)");

    const handleResize = (event) => {
      if (event.matches) {
        dispatch(closeMobileMenu());
      }
    };

    mediaQuery.addEventListener("change", handleResize);

    return () => {
      mediaQuery.removeEventListener("change", handleResize);
    };
  }, [dispatch]);

  return (
    <header
      id="main-navbar"
      className="
        fixed inset-x-0 top-0 z-50
        w-full border-b border-border-light
        bg-white shadow-sm
      "
    >
      <div
        className="
          mx-auto flex h-20 max-w-[1800px]
          items-center justify-between
          gap-5 px-4 sm:px-6 lg:px-12
        "
      >
        {/* =====================================
            Existing Brand and Logo
            ===================================== */}

        <button
          type="button"
          onClick={() => handleNavigation(SECTIONS.HOME)}
          aria-label="Namma Devanga Matrimony Home"
          className="
            flex min-w-0
            items-center gap-3 text-left
          "
        >
          <div
            className="
              flex size-11 shrink-0
              items-center justify-center
              rounded-xl bg-primary text-white
              sm:size-14
            "
          >
            <HeartHandshake size={30} aria-hidden="true" />
          </div>

          <div className="flex min-w-0 flex-col">
            <span
              className="
                text-base font-bold leading-tight
                text-primary sm:text-xl
                nav:whitespace-nowrap xl:text-2xl
              "
            >
              Namma Devanga Matrimony
            </span>

            <span
              className="
                mt-1 hidden text-[11px]
                font-medium tracking-wide
                text-text-muted sm:block
              "
            >
              Meaningful connections. Timeless traditions.
            </span>
          </div>
        </button>

        {/* =====================================
            Login page - Back to Home
            ===================================== */}

        {isLoginPage ? (
          <button
            type="button"
            onClick={() => handleNavigation(SECTIONS.HOME)}
            aria-label="Back to Home"
            className="
              inline-flex shrink-0
              items-center justify-center gap-2
              whitespace-nowrap rounded-full
              border border-primary
              px-3 py-2.5
              text-sm font-semibold text-primary
              transition-colors
              hover:bg-primary
              hover:text-white
              focus-visible:outline-accent
              sm:px-5 sm:py-3
            "
          >
            <ArrowLeft size={18} aria-hidden="true" />

            <span className="hidden sm:inline">Back to Home</span>

            <span className="sm:hidden">Home</span>
          </button>
        ) : (
          <>
            {/* ================================
                Existing Desktop Navigation
                ================================ */}

            <nav
              aria-label="Main navigation"
              className="
                hidden shrink-0 items-center
                gap-7 nav:flex 2xl:gap-10
              "
            >
              {NAVIGATION_LINKS.map((item) => {
                const isActive = isHomePage && activeSection === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigation(item.id)}
                    aria-current={isActive ? "location" : undefined}
                    className={`
                      relative whitespace-nowrap py-2
                      text-base font-semibold
                      transition-colors
                      hover:text-primary
                      ${isActive ? "text-primary" : "text-text-main"}
                    `}
                  >
                    {item.label}

                    <span
                      aria-hidden="true"
                      className={`
                        absolute bottom-0 left-0
                        h-0.5 w-full rounded-full
                        bg-primary
                        transition-opacity duration-75
                        ${isActive ? "opacity-100" : "opacity-0"}
                      `}
                    />
                  </button>
                );
              })}

              {/* Member Login */}

              <NavLink
                to={ROUTES.LOGIN}
                className="
                  inline-flex items-center
                  justify-center gap-2
                  whitespace-nowrap rounded-full
                  bg-primary px-6 py-3
                  text-sm font-semibold text-white
                  transition-colors
                  hover:bg-primary-dark
                "
              >
                <UserRound size={18} aria-hidden="true" />
                Member Login
              </NavLink>
            </nav>

            {/* ================================
                Existing Mobile Menu Toggle
                ================================ */}

            <button
              type="button"
              onClick={() => dispatch(toggleMobileMenu())}
              aria-label={
                isMobileMenuOpen
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-navigation"
              className="
                flex size-10 shrink-0
                items-center justify-center
                rounded-lg border border-border-light
                text-primary hover:bg-primary-light
                nav:hidden
              "
            >
              {isMobileMenuOpen ? (
                <X size={25} aria-hidden="true" />
              ) : (
                <Menu size={25} aria-hidden="true" />
              )}
            </button>
          </>
        )}
      </div>

      {/* =====================================
          Existing Mobile Navigation
          Hidden on login page
          ===================================== */}

      {!isLoginPage && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          hidden={!isMobileMenuOpen}
          className="
            absolute inset-x-0 top-full
            max-h-[calc(100dvh-80px)]
            overflow-y-auto
            border-t border-border-light
            bg-white px-4 py-4 shadow-lg
            nav:hidden
          "
        >
          <div className="flex flex-col gap-2">
            {NAVIGATION_LINKS.map((item) => {
              const isActive = isHomePage && activeSection === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigation(item.id)}
                  aria-current={isActive ? "location" : undefined}
                  className={`
                    rounded-lg px-4 py-3
                    text-left font-medium
                    transition-colors
                    hover:bg-primary-light
                    hover:text-primary
                    ${
                      isActive
                        ? "bg-primary-light text-primary"
                        : "text-text-main"
                    }
                  `}
                >
                  {item.label}
                </button>
              );
            })}

            <NavLink
              to={ROUTES.LOGIN}
              onClick={() => dispatch(closeMobileMenu())}
              className="
                mt-2 flex items-center
                justify-center gap-2
                rounded-full bg-primary
                px-5 py-3 font-semibold
                text-white hover:bg-primary-dark
              "
            >
              <UserRound size={18} aria-hidden="true" />
              Member Login
            </NavLink>
          </div>
        </nav>
      )}
    </header>
  );
};

export default Navbar;
