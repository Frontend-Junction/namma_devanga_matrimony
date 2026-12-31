import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "./useRedux";
import { setActiveSection } from "../features/ui/uiSlice";
import { SECTIONS, NAVIGATION_LINKS } from "../constants/navigation";
import { scrollToSection } from "../utils/scrollToSection";
import { activeSectionFor, sectionFromHash, sectionHash } from "../utils/sectionNavigation";

export function useActiveSection() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const authReady = useAppSelector((s) => s.auth.ready);
  const signedIn = useAppSelector((s) => Boolean(s.auth.member));
  const initialized = useRef(false);
  const last = useRef("");

  useLayoutEffect(() => {
    // Avoid native history restoration racing the explicit section jump on refresh/POP.
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => { window.history.scrollRestoration = previous; };
  }, []);

  useLayoutEffect(() => {
    // The public biodata section is mounted only after auth restoration completes.
    if (!authReady) return;
    const requested = sectionFromHash(location.hash);
    if (signedIn && requested === SECTIONS.BIODATA) return; // Home handles the member redirect.
    let frame = 0;
    let anchor = null;
    const elements = () => NAVIGATION_LINKS.map(({ id }) => document.getElementById(id)).filter(Boolean);
    const navbarHeight = () => document.getElementById("main-navbar")?.offsetHeight ?? 80;
    const update = (id) => {
      if (last.current !== id) {
        last.current = id;
        dispatch(setActiveSection(id));
      }
    };
    const absoluteTop = (element) => element.getBoundingClientRect().top + window.scrollY;
    const cancelAnchor = () => { anchor = null; };

    function alignAnchor(force = false) {
      if (!anchor || !anchor.element.isConnected) return;
      const top = absoluteTop(anchor.element), nav = navbarHeight();
      if (force || Math.abs(top - anchor.top) > 1 || nav !== anchor.nav) {
        scrollToSection(anchor.element.id, { behavior: "instant" });
        anchor.top = absoluteTop(anchor.element);
        anchor.nav = navbarHeight();
        anchor.y = window.scrollY;
      }
    }
    function detect() {
      frame = 0;
      // Ignore a stale listener if another navigation has already changed history.
      if (window.location.pathname !== location.pathname || window.location.hash !== location.hash) return;
      if (anchor) {
        alignAnchor();
        if (Math.abs(window.scrollY - anchor.y) > 4) cancelAnchor();
      }
      const list = elements();
      const active = activeSectionFor(
        list.map((element) => ({ id: element.id, top: element.getBoundingClientRect().top })),
        {
          navHeight: navbarHeight(),
          viewportHeight: window.innerHeight,
          atBottom: window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 5,
        },
      );
      if (!active) return;
      update(active);
      const hash = sectionHash(active);
      if (window.location.hash !== hash) {
        // Replace, don't push: scrolling does not fill the back-button history.
        // React Router's location stays synchronized with the real address bar.
        navigate({ pathname: location.pathname, search: location.search, hash }, {
          replace: true,
          preventScrollReset: true,
          state: { ndmSectionScroll: true },
        });
      }
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(detect); };
    const scrollGenerated = initialized.current &&
      navigationType === "REPLACE" && location.state?.ndmSectionScroll === true;
    initialized.current = true;
    if (!scrollGenerated && requested) {
      const element = document.getElementById(requested);
      if (element) {
        update(requested);
        anchor = { element, top: absoluteTop(element), nav: navbarHeight(), y: window.scrollY };
        alignAnchor(true);
      }
    }
    // A scroll-generated replace must NOT trigger a jump to the section heading.
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Stop anchor correction the moment the person starts interacting.
    window.addEventListener("wheel", cancelAnchor, { passive: true });
    window.addEventListener("touchstart", cancelAnchor, { passive: true });
    window.addEventListener("pointerdown", cancelAnchor, { passive: true });
    window.addEventListener("keydown", cancelAnchor);
    // Masters and other async content can change the height above About/Contact.
    // Keep an explicitly requested target aligned until the user moves away.
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
      alignAnchor();
      schedule();
    }) : null;
    const main = document.querySelector("main");
    if (main) observer?.observe(main);
    for (const element of elements()) observer?.observe(element);
    const nav = document.getElementById("main-navbar");
    if (nav) observer?.observe(nav);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", cancelAnchor);
      window.removeEventListener("touchstart", cancelAnchor);
      window.removeEventListener("pointerdown", cancelAnchor);
      window.removeEventListener("keydown", cancelAnchor);
    };
  }, [authReady, signedIn, location, navigate, navigationType, dispatch]);
}
export default useActiveSection;
