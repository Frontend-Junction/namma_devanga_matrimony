import { useDispatch } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";

import {
  HeartHandshake,
  Heart,
  Phone,
  Mail,
  MapPin,
  ChevronRight,
} from "lucide-react";

import { FaWhatsapp, FaFacebookF, FaInstagram } from "react-icons/fa";

import { SECTIONS } from "../../../constants/navigation";
import { CONTACT_DETAILS } from "../../../constants/contact";
import { setActiveSection } from "../../../features/ui/uiSlice";
import { scrollToSection } from "../../../utils/scrollToSection";

const quickLinks = [
  { id: SECTIONS.HOME, label: "Home" },
  { id: SECTIONS.BIODATA, label: "Create Biodata" },
  { id: SECTIONS.ABOUT, label: "About Us" },
  { id: SECTIONS.CONTACT, label: "Contact Us" },
];

const Footer = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const currentYear = new Date().getFullYear();

  const { whatsapp, phone, email } = CONTACT_DETAILS;

  // Same-page navigation

  const handleNavigation = (sectionId) => {
    dispatch(setActiveSection(sectionId));

    const hash = `#${encodeURIComponent(sectionId)}`;
    if (location.pathname === "/" && window.location.hash === hash) {
      scrollToSection(sectionId, { behavior: "instant" });
      return;
    }
    navigate({
      pathname: "/",
      search: location.pathname === "/" ? location.search : "",
      hash,
    }, { preventScrollReset: true });
  };

  // Social media links

  const socialLinks = [
    {
      id: "whatsapp",
      icon: FaWhatsapp,
      label: "WhatsApp",
      href: whatsapp ? `https://wa.me/${whatsapp}` : "",
      hoverClass: "hover:bg-[#25D366]",
      external: true,
    },
    {
      id: "facebook",
      icon: FaFacebookF,
      label: "Facebook",
      href: import.meta.env.VITE_FACEBOOK_URL,
      hoverClass: "hover:bg-[#1877F2]",
      external: true,
    },
    {
      id: "instagram",
      icon: FaInstagram,
      label: "Instagram",
      href: import.meta.env.VITE_INSTAGRAM_URL,
      hoverClass: "hover:bg-[#E1306C]",
      external: true,
    },
    {
      id: "email",
      icon: Mail,
      label: "Email",
      href: email ? `mailto:${email}` : "",
      hoverClass: "hover:bg-accent hover:text-primary-dark",
      external: false,
    },
  ];

  const contactItems = [
    {
      id: "phone",
      icon: Phone,
      label: phone || "Coming soon",
      href: phone ? `tel:${phone}` : "",
    },
    {
      id: "email",
      icon: Mail,
      label: email || "Coming soon",
      href: email ? `mailto:${email}` : "",
    },
    {
      id: "location",
      icon: MapPin,
      label: "Serving across India",
      href: "",
    },
  ];

  return (
    <footer
      aria-label="Website footer"
      className="
        relative isolate overflow-hidden
        bg-primary-dark text-white
      "
    >
      {/* Gradient Background */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute inset-0 -z-20
          bg-linear-to-br
          from-primary-dark via-primary to-primary-dark
        "
      />

      {/* Diamond Pattern Background */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute inset-0 -z-10
          opacity-40
        "
        style={{
          backgroundImage: `
            repeating-linear-gradient(
              45deg,
              transparent,
              transparent 24px,
              rgba(214, 171, 100, 0.10) 24px,
              rgba(214, 171, 100, 0.10) 25px
            ),
            repeating-linear-gradient(
              -45deg,
              transparent,
              transparent 24px,
              rgba(214, 171, 100, 0.10) 24px,
              rgba(214, 171, 100, 0.10) 25px
            )
          `,
        }}
      />

      {/* Gold Top Border */}

      <div
        aria-hidden="true"
        className="
          absolute inset-x-0 top-0 h-0.75
          bg-linear-to-r
          from-primary via-accent to-primary
        "
      />

      {/* Main Footer Content */}

      <div
        className="
          mx-auto max-w-7xl
          px-5 py-8
          sm:px-8 sm:py-10
          lg:px-12
        "
      >
        <div
          className="
            grid grid-cols-1 gap-7
            sm:grid-cols-2
            lg:grid-cols-[1.5fr_0.8fr_1fr]
            lg:gap-12
          "
        >
          {/* Column 1 - Brand Information */}

          <div className="sm:col-span-2 lg:col-span-1">
            <button
              type="button"
              onClick={() => handleNavigation(SECTIONS.HOME)}
              className="
                group flex cursor-pointer
                items-center gap-3 text-left
              "
            >
              <div
                className="
                  flex size-11 shrink-0
                  items-center justify-center
                  rounded-xl bg-accent
                  text-primary-dark
                  transition-transform duration-300
                  group-hover:scale-105
                  motion-reduce:transform-none
                "
              >
                <HeartHandshake
                  size={26}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </div>

              <div>
                <h2 className="text-lg font-extrabold leading-tight">
                  Namma Devanga <span className="text-accent">Matrimony</span>
                </h2>

                <p className="mt-1 text-xs text-white/65">
                  Meaningful connections. Timeless traditions.
                </p>
              </div>
            </button>

            <p
              className="
                mt-4 max-w-md
                text-sm leading-6 text-white/75
              "
            >
              Connecting Devanga and Nekar families across India, celebrating
              our rich weaving heritage, cultural traditions and shared family
              values.
            </p>

            {/* Social Media Icons */}

            <div className="mt-4 flex flex-wrap gap-2.5">
              {socialLinks
                .filter((item) => item.href)
                .map((item) => {
                  const Icon = item.icon;

                  return (
                    <a
                      key={item.id}
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noopener noreferrer" : undefined}
                      aria-label={item.label}
                      title={item.label}
                      className={`
                        flex size-9 items-center
                        justify-center rounded-lg
                        border border-white/15
                        bg-white/10 text-accent
                        transition-all duration-300
                        hover:-translate-y-1
                        hover:border-transparent
                        hover:text-white
                        motion-reduce:transform-none
                        ${item.hoverClass}
                      `}
                    >
                      <Icon size={17} aria-hidden="true" />
                    </a>
                  );
                })}
            </div>
          </div>

          {/* Column 2 - Quick Links */}

          <nav aria-label="Footer navigation">
            <h3 className="text-base font-bold text-white">Quick Links</h3>

            <div className="mt-2 h-0.5 w-8 rounded-full bg-accent" />

            <ul className="mt-4 space-y-2.5">
              {quickLinks.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleNavigation(item.id)}
                    className="
                      group flex cursor-pointer
                      items-center gap-2
                      text-sm text-white/75
                      transition-colors duration-300
                      hover:text-accent
                    "
                  >
                    <ChevronRight
                      size={15}
                      aria-hidden="true"
                      className="
                        text-accent
                        transition-transform duration-300
                        group-hover:translate-x-1
                        motion-reduce:transform-none
                      "
                    />

                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Column 3 - Contact Information */}

          <div>
            <h3 className="text-base font-bold text-white">Get in Touch</h3>

            <div className="mt-2 h-0.5 w-8 rounded-full bg-accent" />

            <div className="mt-4 space-y-3">
              {contactItems.map((item) => {
                const Icon = item.icon;

                return (
                  <div key={item.id} className="flex items-start gap-3">
                    <Icon
                      size={17}
                      className="mt-0.5 shrink-0 text-accent"
                      aria-hidden="true"
                    />

                    {item.href ? (
                      <a
                        href={item.href}
                        className="
                          min-w-0 wrap-break-word
                          text-sm text-white/75
                          transition-colors duration-300
                          hover:text-accent
                        "
                      >
                        {item.label}
                      </a>
                    ) : (
                      <span className="text-sm text-white/75">
                        {item.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Footer */}

      {/* Bottom Footer */}

      <div className="border-t border-accent/20 bg-black/20">
        <div
          className="
      mx-auto flex max-w-7xl
      flex-col items-center
      justify-between gap-3
      px-5 py-3
      text-center sm:px-8
      lg:flex-row lg:px-12
      lg:text-left
    "
        >
          <p className="text-xs leading-6 text-white/70">
            © {currentYear}{" "}
            <span className="font-semibold text-accent">
              Namma Devanga Matrimony.
            </span>{" "}
            All rights reserved.
          </p>

          <p className="flex items-center gap-1.5 text-xs text-white/75">
            Made with
            <Heart
              size={13}
              className="fill-accent text-accent"
              aria-label="love"
            />
            for our community
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
