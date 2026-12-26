import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

const DEFAULT_SCROLL_HEIGHT = 400;

const BackToTop = ({ scrollThreshold = DEFAULT_SCROLL_HEIGHT }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsVisible(window.scrollY > scrollThreshold);
    };

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    // Check initial scroll position
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [scrollThreshold]);

  const handleBackToTop = () => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "instant" : "smooth",
    });
  };

  return (
    <button
      type="button"
      onClick={handleBackToTop}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={isVisible ? 0 : -1}
      aria-hidden={!isVisible}
      className={`
        group fixed bottom-5 right-5 z-40
        flex size-11 items-center justify-center
        rounded-full
        border border-accent
        bg-primary text-white
        shadow-lg shadow-primary/25
        cursor-pointer

        transition-all duration-300 ease-in-out

        hover:bg-accent
        hover:text-primary-dark
        hover:shadow-xl
        hover:-translate-y-1

        active:scale-95

        focus-visible:outline-2
        focus-visible:outline-offset-4
        focus-visible:outline-primary

        sm:bottom-7 sm:right-7 sm:size-12

        motion-reduce:transition-none
        motion-reduce:transform-none

        ${
          isVisible
            ? "visible translate-y-0 opacity-100"
            : "invisible pointer-events-none translate-y-4 opacity-0"
        }
      `}
    >
      <ArrowUp
        size={22}
        strokeWidth={2.5}
        aria-hidden="true"
        className="
          transition-transform duration-300
          group-hover:-translate-y-0.5
          motion-reduce:transform-none
        "
      />
    </button>
  );
};

export default BackToTop;
