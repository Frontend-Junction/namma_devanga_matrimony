import { useEffect, useState } from "react";

import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import { HeartHandshake, LogOut, Menu, X } from "lucide-react";

import { signOut } from "../../../services/api";

import {
  MEMBER_NAVIGATION_LINKS,
  ROUTES,
  SECTIONS,
} from "../../../constants/navigation";

import { scrollToSection } from "../../../utils/scrollToSection";

const MemberNavbar = () => {
  const [logoutError, setLogoutError] = useState("");

  const location = useLocation();
  const navigate = useNavigate();

  const [openAtLocation, setOpenAtLocation] = useState(null);

  const isMobileMenuOpen = openAtLocation === location.key;

  const closeMobileMenu = () => {
    setOpenAtLocation(null);
  };

  const toggleMobileMenu = () => {
    setOpenAtLocation((previous) =>
      previous === location.key ? null : location.key,
    );
  };

  // Close mobile navigation when switching to desktop

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 90rem)");

    const handleResize = (event) => {
      if (event.matches) {
        setOpenAtLocation(null);
      }
    };

    mediaQuery.addEventListener("change", handleResize);

    return () => {
      mediaQuery.removeEventListener("change", handleResize);
    };
  }, []);

  // Close mobile menu using Escape

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpenAtLocation(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Navigate to Home

  const handleHome = (event) => {
    if (
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      !event.altKey &&
      location.pathname === ROUTES.HOME &&
      location.hash === `#${SECTIONS.HOME}`
    ) {
      event.preventDefault();

      scrollToSection(SECTIONS.HOME);
    }

    closeMobileMenu();
  };

  // Logout

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (e) {
      setLogoutError(e.message);
      return;
    }

    closeMobileMenu();

    navigate(ROUTES.LOGIN, {
      replace: true,
    });
  };

  // Check active navigation

  const getIsActive = (isActive, item) => {
    return (
      isActive ||
      (item.to === ROUTES.DASHBOARD &&
        location.pathname === ROUTES.EDIT_BIODATA)
    );
  };

  return (
    <header
      id="main-navbar"
      className="
        fixed inset-x-0 top-0 z-50
        w-full border-b border-border-light
        bg-white shadow-sm
      "
    >
      {logoutError && (
        <div role="alert" className="bg-red-50 px-4 py-2 text-red-800">
          {logoutError}
        </div>
      )}
      {/* Navbar Container */}

      <div
        className="
          mx-auto flex h-20
          w-full max-w-[1800px]
          items-center justify-between
          gap-3 px-3
          sm:gap-4 sm:px-6
          lg:px-5
          xl:gap-6 xl:px-8
          2xl:px-10
        "
      >
        {/* Brand and Logo */}

        <Link
          to={{
            pathname: ROUTES.HOME,
            hash: `#${SECTIONS.HOME}`,
          }}
          onClick={handleHome}
          className="
            flex min-w-0 flex-1
            items-center gap-2.5
            sm:gap-3
          "
        >
          <div
            className="
              flex size-10 shrink-0
              items-center justify-center
              rounded-xl bg-primary text-white
              sm:size-12
              lg:size-11
              xl:size-13
              2xl:size-14
            "
          >
            <HeartHandshake size={27} aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <span
              className="
                block text-sm font-bold
                leading-tight text-primary
                sm:text-lg
                lg:truncate lg:text-base
                xl:text-xl
                2xl:text-2xl
              "
            >
              Namma Devanga Matrimony
            </span>

            <span
              className="
                mt-1 hidden text-[10px]
                text-text-muted
                sm:block
                lg:truncate
                xl:text-xs
              "
            >
              Meaningful connections. Timeless traditions.
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}

        <nav
          aria-label="Member navigation"
          className="
            hidden shrink-0 items-center
            gap-3 2xl:flex
            xl:gap-5
            2xl:gap-7
          "
        >
          {MEMBER_NAVIGATION_LINKS.map((item) => (
            <NavLink
              key={item.to}
              end
              to={{
                pathname: item.to,
                hash: item.hash || "",
              }}
              onClick={item.to === ROUTES.HOME ? handleHome : closeMobileMenu}
              className={({ isActive }) => `
                relative whitespace-nowrap
                py-3 text-[13px] font-semibold
                transition-colors
                xl:text-sm
                2xl:text-base
                after:absolute
                after:inset-x-0
                after:bottom-1
                after:h-0.5
                after:rounded-full
                after:bg-accent
                after:transition-opacity
                after:duration-100
                hover:text-primary
                hover:after:opacity-100

                ${
                  getIsActive(isActive, item)
                    ? "text-primary after:opacity-100"
                    : "text-text-main after:opacity-0"
                }
              `}
            >
              {item.label}
            </NavLink>
          ))}

          {/* Desktop Logout */}

          <button
            type="button"
            onClick={handleLogout}
            className="
              inline-flex shrink-0
              items-center justify-center
              gap-2 whitespace-nowrap
              rounded-full border border-primary
              px-3.5 py-2.5
              text-[13px] font-semibold
              text-primary transition-colors
              hover:bg-primary hover:text-white
              xl:px-5 xl:text-sm
              2xl:px-6
            "
          >
            <LogOut size={18} aria-hidden="true" />
            Logout
          </button>
        </nav>

        {/* Mobile Menu Toggle */}

        <button
          type="button"
          onClick={toggleMobileMenu}
          aria-label={
            isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          aria-expanded={isMobileMenuOpen}
          aria-controls="member-mobile-navigation"
          className="
            flex size-10 shrink-0
            items-center justify-center
            rounded-xl border border-border-light
            text-primary transition-colors
            hover:bg-primary-light
            2xl:hidden
          "
        >
          {isMobileMenuOpen ? (
            <X size={24} aria-hidden="true" />
          ) : (
            <Menu size={24} aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Navigation */}

      {isMobileMenuOpen && (
        <nav
          id="member-mobile-navigation"
          aria-label="Mobile member navigation"
          className="
            absolute inset-x-0 top-full
            max-h-[calc(100dvh-80px)]
            overflow-y-auto
            border-t border-border-light
            bg-white px-3 py-3
            shadow-lg
            sm:px-6
            2xl:hidden
          "
        >
          <div className="flex flex-col gap-1.5">
            {MEMBER_NAVIGATION_LINKS.map((item) => (
              <NavLink
                key={item.to}
                end
                to={{
                  pathname: item.to,
                  hash: item.hash || "",
                }}
                onClick={item.to === ROUTES.HOME ? handleHome : closeMobileMenu}
                className={({ isActive }) => `
                  rounded-xl px-4 py-3
                  text-sm font-semibold
                  transition-colors
                  sm:text-base

                  ${
                    getIsActive(isActive, item)
                      ? "bg-primary-light text-primary"
                      : "text-text-main hover:bg-cream hover:text-primary"
                  }
                `}
              >
                {item.label}
              </NavLink>
            ))}

            {/* Mobile Logout */}

            <button
              type="button"
              onClick={handleLogout}
              className="
                mt-3 inline-flex w-full
                items-center justify-center gap-2
                rounded-full border border-primary
                px-5 py-3
                text-sm font-semibold text-primary
                transition-colors
                hover:bg-primary hover:text-white
              "
            >
              <LogOut size={18} aria-hidden="true" />
              Logout
            </button>
          </div>
        </nav>
      )}
    </header>
  );
};

export default MemberNavbar;
