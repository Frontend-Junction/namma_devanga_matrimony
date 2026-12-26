import {
  Star,
  UsersRound,
  ShieldCheck,
  LockKeyhole,
  Smartphone,
  IndianRupee,
} from "lucide-react";

import { FaWhatsapp } from "react-icons/fa";

const features = [
  {
    id: "community",
    icon: UsersRound,
    title: "Community Focused",
    description:
      "Dedicated to Devanga and Nekar families across India, embracing diverse sub-castes, regional customs, cultural heritage, and shared family traditions.",
    iconColor: "text-primary",
  },
  {
    id: "verification",
    icon: ShieldCheck,
    title: "Profile Verification",
    description:
      "A profile review process designed to encourage genuine connections, improve trust, and provide a reliable matrimonial experience for our community.",
    iconColor: "text-accent",
  },
  {
    id: "support",
    icon: FaWhatsapp,
    title: "WhatsApp Support",
    description:
      "Connect with our support team for assistance with registration, biodata creation, profile-related questions, and general enquiries.",
    iconColor: "text-green-600",
  },
  {
    id: "privacy",
    icon: LockKeyhole,
    title: "Privacy Focused",
    description:
      "Designed to protect your personal information and provide control over your contact details and matrimonial profile visibility.",
    iconColor: "text-primary",
  },
  {
    id: "responsive",
    icon: Smartphone,
    title: "Mobile Friendly",
    description:
      "Enjoy a seamless and user-friendly matrimonial experience across smartphones, tablets, laptops, and desktop computers.",
    iconColor: "text-accent",
  },
  {
    id: "registration",
    icon: IndianRupee,
    title: "Free Registration",
    description:
      "Create your basic matrimonial profile for free and begin your journey towards finding a compatible life partner within our community.",
    iconColor: "text-primary",
  },
];

const FeaturesSection = () => {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="
        relative overflow-hidden
        bg-cream py-14
        sm:py-20 lg:py-24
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
          {/* Section Label */}

          <div
            className="
              inline-flex items-center justify-center
              gap-2 rounded-full
              border border-accent/30
              bg-primary-light
              px-4 py-2
              text-[10px] font-bold
              tracking-[0.15em]
              text-primary uppercase
              sm:text-xs
            "
          >
            <Star
              size={14}
              className="fill-accent text-accent"
              aria-hidden="true"
            />
            Why Namma Devanga Matrimony
          </div>

          {/* Main Title */}

          <h2
            id="features-heading"
            className="
              mt-5 text-3xl font-extrabold
              tracking-tight text-primary
              sm:text-4xl lg:text-5xl
            "
          >
            Built for Our Community
          </h2>

          {/* Decorative Underline */}

          <div
            aria-hidden="true"
            className="
              mx-auto mt-5 h-1 w-14
              rounded-full bg-accent
            "
          />

          {/* Section Description */}

          <p
            className="
              mx-auto mt-6 max-w-2xl
              text-base leading-relaxed
              text-text-muted
              sm:text-lg
            "
          >
            Thoughtfully designed for the Devanga and Nekar community across
            India, keeping our culture, traditions, family values, and modern
            matrimonial needs at the heart of everything we do.
          </p>
        </div>

        {/* Features Grid */}

        <div
          className="
            mt-10 grid grid-cols-1
            gap-5 sm:mt-12
            sm:grid-cols-2
            lg:grid-cols-3 lg:gap-6
          "
        >
          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <article
                key={feature.id}
                className="
                    group relative flex h-full
                    flex-col overflow-hidden rounded-2xl
                    border border-border-light
                    bg-white p-6 shadow-sm
                    transition-all duration-300
                    hover:-translate-y-1
                    hover:border-accent/60
                    hover:shadow-xl
                    hover:shadow-primary/10
                    sm:p-7
                    motion-reduce:transform-none
                    motion-reduce:transition-none

                    before:absolute
                    before:top-0
                    before:left-0
                    before:h-[3px]
                    before:w-full
                    before:bg-linear-to-r
                    before:from-primary
                    before:to-accent
                    before:origin-left
                    before:scale-x-0
                    before:transition-transform
                    before:duration-500
                    before:ease-in-out
                    before:content-['']

                    hover:before:scale-x-100
                    motion-reduce:before:transition-none
                "
              >
                {/* Feature Icon */}

                <div
                  className={`
                    mb-5 flex size-14
                    items-center justify-center
                    rounded-xl
                    border border-accent/25
                    bg-cream
                    transition-colors duration-300
                    group-hover:bg-primary-light
                    ${feature.iconColor}
                  `}
                >
                  <Icon size={27} strokeWidth={2} aria-hidden="true" />
                </div>

                {/* Feature Title */}

                <h3
                  className="
                    text-lg font-bold
                    text-primary sm:text-xl
                  "
                >
                  {feature.title}
                </h3>

                {/* Feature Description */}

                <p
                  className="
                    mt-3 text-sm
                    leading-7 text-text-muted
                    sm:text-base
                  "
                >
                  {feature.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
