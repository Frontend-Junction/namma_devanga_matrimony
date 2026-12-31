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
import "./MemberNavbar.css";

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
    const mediaQuery = window.matchMedia("(min-width: 1024px)");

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
        member-navbar fixed inset-x-0 top-0 z-50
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
          member-navbar-inner mx-auto flex h-20
          w-full items-center justify-between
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
            member-navbar-brand flex min-w-0 flex-1
            items-center
          "
        >
          <div
            className="
              member-navbar-logo flex shrink-0
              items-center justify-center
              rounded-xl bg-primary text-white
            "
          >
            <HeartHandshake size={27} aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <span
              className="
                member-navbar-title block font-bold
                leading-tight text-primary
              "
            >
              Namma Devanga Matrimony
            </span>

            <span
              className="
                member-navbar-tagline mt-1 text-text-muted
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
            member-navbar-desktop shrink-0 items-center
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
                member-navbar-link relative whitespace-nowrap
                py-3 font-semibold
                transition-colors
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
              member-navbar-logout inline-flex shrink-0
              items-center justify-center
              gap-2 whitespace-nowrap
              rounded-full border border-primary
              font-semibold text-primary transition-colors
              hover:bg-primary hover:text-white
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
            member-navbar-toggle size-10 shrink-0
            items-center justify-center
            rounded-xl border border-border-light
            text-primary transition-colors
            hover:bg-primary-light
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

      <nav
          id="member-mobile-navigation"
          aria-label="Mobile member navigation"
          hidden={!isMobileMenuOpen}
          className="
            member-navbar-mobile absolute inset-x-0 top-full
            max-h-[calc(100dvh-80px)]
            overflow-y-auto
            border-t border-border-light
            bg-white px-3 py-3
            shadow-lg
            sm:px-6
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
    </header>
  );
};

export default MemberNavbar;
