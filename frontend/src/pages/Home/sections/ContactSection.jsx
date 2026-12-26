import { PhoneCall } from "lucide-react";

import { SECTIONS } from "../../../constants/navigation";

import ContactInfo from "../components/Contact/ContactInfo";
import ContactForm from "../components/Contact/ContactForm";

const ContactSection = () => {
  return (
    <section
      id={SECTIONS.CONTACT}
      aria-labelledby="contact-heading"
      className="
        relative scroll-mt-20
        overflow-hidden bg-white
        py-14 sm:py-20 lg:py-24
      "
    >
      <div
        className="
          mx-auto w-full max-w-7xl
          px-5 sm:px-8 lg:px-12
        "
      >
        {/* Section Heading */}

        <div className="mx-auto max-w-3xl text-center">
          <div
            className="
              inline-flex items-center
              justify-center gap-2
              rounded-full
              border border-accent/30
              bg-primary-light
              px-4 py-2
              text-xs font-bold
              tracking-[0.15em]
              text-primary uppercase
            "
          >
            <PhoneCall size={15} aria-hidden="true" />
            Get in Touch
          </div>

          <h2
            id="contact-heading"
            className="
              mt-5 text-3xl font-extrabold
              tracking-tight text-primary
              sm:text-4xl lg:text-5xl
            "
          >
            We're Here to Help
          </h2>

          <div
            aria-hidden="true"
            className="
              mx-auto mt-5 h-1 w-14
              rounded-full bg-accent
            "
          />

          <p
            className="
              mx-auto mt-6 max-w-2xl
              text-base leading-relaxed
              text-text-muted sm:text-lg
            "
          >
            Have questions about registration, biodata creation, profile
            management, or our matrimonial services? We're here to support every
            step of your journey towards finding a life partner.
          </p>
        </div>

        {/* Contact Information and Form */}

        <div
          className="
            mt-12 grid grid-cols-1
            items-start gap-10
            lg:mt-16
            lg:grid-cols-[0.85fr_1.15fr]
            lg:gap-16
          "
        >
          <ContactInfo />

          <ContactForm />
        </div>
      </div>
    </section>
  );
};

export default ContactSection;
