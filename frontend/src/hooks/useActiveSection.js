import { useEffect, useRef } from "react";

import { useLocation } from "react-router-dom";

import { useAppDispatch } from "./useRedux";

import { setActiveSection } from "../features/ui/uiSlice";

import { SECTIONS, NAVIGATION_LINKS } from "../constants/navigation";
import { scrollToSection } from "../utils/scrollToSection";

export function useActiveSection() {
  const dispatch = useAppDispatch();

  const location = useLocation();

  const initialLoad = useRef(true);

  useEffect(() => {
    let navigationFrame;
    let scrollFrame = null;
    let unlockTimer;

    let isNavigating = true;

    // ========================================
    // Navbar height
    // ========================================

    function getNavbarHeight() {
      const navbar = document.getElementById("main-navbar");

      return navbar?.offsetHeight ?? 80;
    }

    // ========================================
    // Get section from URL hash
    // ========================================

    function getHashSection() {
      try {
        const sectionId = decodeURIComponent(location.hash.slice(1));

        if (Object.values(SECTIONS).includes(sectionId)) {
          return sectionId;
        }
      } catch {
        // Use Home for invalid hashes.
      }

      return SECTIONS.HOME;
    }

    const targetSection = getHashSection();

    let currentActiveSection = targetSection;

    // ========================================
    // Get navigation sections
    // ========================================

    const sections = NAVIGATION_LINKS.map((item) =>
      document.getElementById(item.id),
    )
      .filter(Boolean)
      .sort(
        (a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top,
      );

    // ========================================
    // Update Redux only when section changes
    // ========================================

    function updateActiveSection(sectionId) {
      if (currentActiveSection === sectionId) {
        return;
      }

      currentActiveSection = sectionId;

      dispatch(setActiveSection(sectionId));
    }

    // ========================================
    // Detect currently visible section
    // ========================================

    function detectActiveSection() {
      if (sections.length === 0) {
        return;
      }

      const navbarHeight = getNavbarHeight();

      const availableHeight = window.innerHeight - navbarHeight;

      const detectionPoint = navbarHeight + availableHeight * 0.5;

      let activeSection = SECTIONS.HOME;

      for (const section of sections) {
        const rect = section.getBoundingClientRect();

        if (rect.top <= detectionPoint) {
          activeSection = section.id;
        }
      }

      // Highlight last section at page bottom.

      const documentHeight = document.documentElement.scrollHeight;

      const isAtBottom =
        documentHeight > window.innerHeight &&
        window.scrollY + window.innerHeight >= documentHeight - 5;

      if (isAtBottom) {
        activeSection = sections[sections.length - 1].id;
      }

      updateActiveSection(activeSection);
    }

    // ========================================
    // Schedule scroll detection
    // Maximum once per animation frame
    // ========================================

    function scheduleScrollDetection() {
      if (scrollFrame !== null) {
        return;
      }

      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = null;

        if (!isNavigating) {
          detectActiveSection();
        }
      });
    }

    // ========================================
    // Release programmatic navigation lock
    // ========================================

    function scheduleNavigationUnlock() {
      window.clearTimeout(unlockTimer);

      unlockTimer = window.setTimeout(() => {
        isNavigating = false;
      }, 150);
    }

    // ========================================
    // Scroll event
    // ========================================

    function handleScroll() {
      // Keep explicitly selected navigation
      // highlighted during smooth scrolling.

      if (isNavigating) {
        scheduleNavigationUnlock();

        return;
      }

      // Update highlighting immediately
      // during manual scrolling.

      scheduleScrollDetection();
    }

    // ========================================
    // Manual scrolling interrupts navigation
    // ========================================

    function handleManualScroll() {
      if (isNavigating) {
        isNavigating = false;

        window.clearTimeout(unlockTimer);
      }

      scheduleScrollDetection();
    }

    // ========================================
    // Handle keyboard scrolling
    // ========================================

    function handleKeyDown(event) {
      const scrollKeys = [
        "ArrowUp",
        "ArrowDown",
        "PageUp",
        "PageDown",
        "Home",
        "End",
        " ",
      ];

      // Do not interfere with form fields.

      if (
        event.target instanceof Element &&
        event.target.closest(
          "input, textarea, select, button, [contenteditable]",
        )
      ) {
        return;
      }

      if (scrollKeys.includes(event.key)) {
        handleManualScroll();
      }
    }

    // ========================================
    // Set active section from URL immediately
    // ========================================

    dispatch(setActiveSection(targetSection));

    // ========================================
    // Register events
    // ========================================

    window.addEventListener("scroll", handleScroll, { passive: true });

    window.addEventListener("wheel", handleManualScroll, { passive: true });

    window.addEventListener("touchmove", handleManualScroll, { passive: true });

    window.addEventListener("keydown", handleKeyDown);

    window.addEventListener("resize", scheduleScrollDetection);

    // ========================================
    // Scroll to selected URL section
    // ========================================

    navigationFrame = window.requestAnimationFrame(() => {
      const target = document.getElementById(targetSection);

      if (!target) {
        isNavigating = false;
        scheduleScrollDetection();
        return;
      }

      scrollToSection(targetSection, {
        behavior: initialLoad.current ? "instant" : "smooth",
      });

      initialLoad.current = false;

      scheduleNavigationUnlock();
    });

    // ========================================
    // Cleanup
    // ========================================

    return () => {
      window.clearTimeout(unlockTimer);

      window.cancelAnimationFrame(navigationFrame);

      if (scrollFrame !== null) {
        window.cancelAnimationFrame(scrollFrame);
      }

      window.removeEventListener("scroll", handleScroll);

      window.removeEventListener("wheel", handleManualScroll);

      window.removeEventListener("touchmove", handleManualScroll);

      window.removeEventListener("keydown", handleKeyDown);

      window.removeEventListener("resize", scheduleScrollDetection);
    };
  }, [location.hash, location.pathname, dispatch]);
}

export default useActiveSection;
