import {
  Info,
  Eye,
  Target,
  ShieldCheck,
  UsersRound,
  HeartHandshake,
} from "lucide-react";

import { SECTIONS } from "../../../constants/navigation";

const aboutValues = [
  {
    id: "vision",
    icon: Eye,
    title: "Our Vision",
    description:
      "To become a trusted matrimonial platform for Devanga and Nekar families across India, connecting individuals and families with dignity, respect, privacy, and care.",
  },
  {
    id: "mission",
    icon: Target,
    title: "Our Mission",
    description:
      "To help individuals find compatible life partners while preserving our rich cultural identity, traditional customs, and family values, making matrimony accessible and meaningful for our community.",
  },
  {
    id: "commitment",
    icon: ShieldCheck,
    title: "Our Commitment",
    description:
      "To promote genuine profiles, responsible profile verification, personal privacy, and a respectful matrimonial experience built on trust and transparency.",
  },
  {
    id: "unity",
    icon: UsersRound,
    title: "Community Unity",
    description:
      "To celebrate the diverse sub-castes, languages, regional customs, and traditions of the Devanga and Nekar community, strengthening relationships across India.",
  },
];

const AboutSection = () => {
  return (
    <section
      id={SECTIONS.ABOUT}
      aria-labelledby="about-heading"
      className="
        relative overflow-hidden
        bg-cream py-14
        sm:py-20 lg:py-24
        scroll-mt-20
      "
    >
      <div
        className="
          mx-auto w-full max-w-7xl
          px-5 sm:px-8 lg:px-12
        "
      >
        <div
          className="
            grid grid-cols-1
            items-center gap-12
            lg:grid-cols-2 lg:gap-16
          "
        >
          {/* Left Side - Our Story */}

          <div className="relative pb-20 sm:pb-16">
            <div
              className="
                relative isolate overflow-hidden
                rounded-3xl
                bg-linear-to-br
                from-primary-dark
                via-primary
                to-primary-dark
                p-6 pb-16
                text-white
                shadow-xl shadow-primary/10
                sm:p-9 sm:pb-20
              "
            >
              {/* Decorative Background */}

              <div
                aria-hidden="true"
                className="
                  pointer-events-none
                  absolute -top-20 -right-20
                  -z-10 size-60
                  rounded-full bg-accent/10
                "
              />

              <div
                aria-hidden="true"
                className="
                  pointer-events-none
                  absolute -bottom-24 -left-24
                  -z-10 size-64
                  rounded-full bg-white/5
                "
              />

              {/* Story Heading */}

              <h3
                className="
                  text-2xl font-extrabold
                  sm:text-3xl
                "
              >
                Our Story
              </h3>

              <div
                aria-hidden="true"
                className="
                  mt-4 h-1 w-12
                  rounded-full bg-accent
                "
              />

              {/* Story Content */}

              <div
                className="
                  mt-6 space-y-5
                  text-sm leading-7
                  text-primary-light/90
                  sm:text-base sm:leading-8
                "
              >
                <p>
                  Namma Devanga Matrimony was created with a vision to bring
                  together Devanga and Nekar individuals and families across
                  India through meaningful matrimonial connections rooted in
                  shared culture, traditions, and family values.
                </p>

                <p>
                  The Devanga community has a proud heritage of traditional
                  handloom weaving, skilled craftsmanship, and contributions to
                  India's textile culture. Sri Devala Maharshi holds a revered
                  place in the community's spiritual and cultural traditions.
                </p>

                <p>
                  Celebrating our diverse sub-castes, languages, regional
                  customs, and traditions, we aim to bridge the gap between
                  timeless heritage and modern matrimonial aspirations, helping
                  individuals find compatible life partners with mutual
                  understanding, respect, and trust.
                </p>
              </div>
            </div>

            {/* Overlapping Gold Card */}

            <div
              className="
                absolute right-0 bottom-0
                left-4 rounded-2xl
                bg-linear-to-r
                from-accent to-[#E8C78E]
                p-5 text-primary-dark
                shadow-xl shadow-primary/10
                sm:left-8 sm:p-6
              "
            >
              <div className="flex items-center gap-3">
                <HeartHandshake
                  size={30}
                  strokeWidth={1.8}
                  className="shrink-0"
                  aria-hidden="true"
                />

                <h3
                  className="
                    text-xl font-extrabold
                    sm:text-2xl
                  "
                >
                  United by Heritage
                </h3>
              </div>

              <p
                className="
                  mt-2 text-sm font-medium
                  leading-relaxed
                "
              >
                Weaving relationships across India, beyond generations.
              </p>
            </div>
          </div>

          {/* Right Side - About Us */}

          <div>
            {/* Section Label */}

            <div
              className="
                inline-flex items-center
                gap-2 rounded-full
                border border-accent/30
                bg-primary-light
                px-4 py-2
                text-xs font-bold
                tracking-[0.15em]
                text-primary uppercase
              "
            >
              <Info size={15} className="text-primary" aria-hidden="true" />
              About Us
            </div>

            {/* Section Heading */}

            <h2
              id="about-heading"
              className="
                mt-5 text-3xl
                font-extrabold leading-tight
                tracking-tight text-primary
                sm:text-4xl lg:text-5xl
              "
            >
              Built on Community,
              <span className="block">Heritage & Trust</span>
            </h2>

            {/* Decorative Underline */}

            <div
              aria-hidden="true"
              className="
                mt-5 h-1 w-14
                rounded-full bg-accent
              "
            />

            {/* Vision, Mission and Values */}

            <div className="mt-8 space-y-7">
              {aboutValues.map((item) => {
                const Icon = item.icon;

                return (
                  <div
                    key={item.id}
                    className="
                      group flex
                      items-start gap-4
                    "
                  >
                    {/* Icon */}

                    <div
                      className="
                        flex size-12 shrink-0
                        items-center justify-center
                        rounded-xl
                        border border-accent/30
                        bg-primary-light
                        text-primary
                        transition-all duration-300
                        group-hover:border-primary
                        group-hover:bg-primary
                        group-hover:text-white
                        sm:size-14
                      "
                    >
                      <Icon size={25} strokeWidth={1.8} aria-hidden="true" />
                    </div>

                    {/* Content */}

                    <div className="flex-1">
                      <h3
                        className="
                          text-lg font-bold
                          text-primary
                        "
                      >
                        {item.title}
                      </h3>

                      <p
                        className="
                          mt-1.5 text-sm
                          leading-7 text-text-muted
                          sm:text-base
                        "
                      >
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AboutSection;
