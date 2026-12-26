import { Link } from "react-router-dom";

import {
  HeartHandshake,
  UserRoundPlus,
  LogIn,
  UsersRound,
  Heart,
  ChevronDown,
} from "lucide-react";

import { ROUTES, SECTIONS } from "../../../constants/navigation";

import { scrollToSection } from "../../../utils/scrollToSection";

const communityValues = [
  {
    id: "community",
    icon: UsersRound,
    title: "One Community",
    description: "Connecting families across India",
  },
  {
    id: "tradition",
    icon: HeartHandshake,
    title: "Shared Heritage",
    description: "Preserving culture and traditions",
  },
  {
    id: "relationships",
    icon: Heart,
    title: "Meaningful Bonds",
    description: "Building lifelong relationships",
  },
];

const HeroSection = () => {
  return (
    <section
      id={SECTIONS.HOME}
      className="
        hero-background relative isolate
        flex min-h-[calc(100dvh-80px)]
        items-center overflow-hidden
        text-white
      "
    >
      {/* Decorative Background */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute
          -top-40 -right-40 size-125
          rounded-full bg-accent/10
          blur-[150px]
        "
      />

      <div
        aria-hidden="true"
        className="
          pointer-events-none absolute
          -bottom-40 -left-40 size-125
          rounded-full bg-primary-light/10
          blur-[150px]
        "
      />

      {/* Main Hero Content */}

      <div
        className="
          relative z-10 mx-auto
          w-full max-w-7xl
          px-5 py-14
          text-center
          sm:px-8 sm:py-16
          lg:px-12 lg:py-20
        "
      >
        {/* Community Introduction */}

        <div
          className="
            mx-auto inline-flex
            items-center justify-center
            gap-2 rounded-full
            border border-accent/40
            bg-accent/10
            px-4 py-2
            text-xs font-semibold
            text-accent
            sm:px-6 sm:text-sm
          "
        >
          <HeartHandshake size={18} className="shrink-0" aria-hidden="true" />

          <span>Celebrating Our Community, Culture & Heritage</span>
        </div>

        {/* Main Heading */}

        <h1
          className="
            mx-auto mt-7 max-w-5xl
            text-[clamp(2.25rem,5vw,4.75rem)]
            leading-[1.15]
            font-extrabold
            tracking-tight
          "
        >
          <span className="block">Welcome to Namma</span>

          <span className="mt-2 block text-accent">Devanga Matrimony</span>
        </h1>

        {/* Tagline */}

        <p
          className="
            mt-6 text-lg
            font-medium text-primary-light
            sm:text-xl lg:text-2xl
          "
        >
          Meaningful connections. Timeless traditions.
        </p>

        {/* Decorative Divider */}

        <div
          aria-hidden="true"
          className="
            mx-auto my-7 flex
            items-center justify-center gap-3
          "
        >
          <span className="h-px w-14 bg-accent/50 sm:w-24" />

          <Heart size={17} className="text-accent" />

          <span className="h-px w-14 bg-accent/50 sm:w-24" />
        </div>

        {/* Community Description */}

        <div
          className="
    mx-auto max-w-5xl
    space-y-4 text-base
    leading-relaxed
    text-primary-light/90
    sm:text-lg lg:leading-8
  "
        >
          <p>
            A dedicated matrimonial platform connecting Devanga and Nekar
            individuals and families across India, celebrating our rich cultural
            heritage, shared traditions, and timeless family values.
          </p>

          <p>
            The Devanga community has a proud legacy of traditional handloom
            weaving, skilled craftsmanship, and contributions to India's textile
            heritage. Inspired by the teachings and traditions associated with
            Sri Devala Maharshi, generations of Devanga families have preserved
            their cultural and spiritual identity.
          </p>

          <p>
            Embracing diverse sub-castes, regional traditions, languages, and
            customs, our platform brings families together while respecting
            individual preferences, mutual understanding, and personal
            aspirations. We aim to help individuals find compatible life
            partners and build lifelong relationships founded on love, trust,
            and respect.
          </p>

          <p className="font-semibold text-accent">
            Weaving Relationships. Connecting Families. Preserving Traditions.
          </p>
        </div>

        {/* Action Buttons */}

        <div
          className="
            mx-auto mt-9 flex
            max-w-sm flex-col
            items-stretch justify-center
            gap-4
            sm:max-w-none sm:flex-row
            sm:items-center
          "
        >
          {/* Create Biodata Button */}

          <button
            type="button"
            onClick={() => scrollToSection(SECTIONS.BIODATA)}
            className="
              inline-flex items-center
              justify-center gap-3
              rounded-full bg-accent
              px-8 py-4
              text-base font-bold
              text-primary-dark
              shadow-lg shadow-black/10
              transition-all duration-300
              hover:-translate-y-0.5
              hover:bg-accent/90
              hover:shadow-xl
              active:scale-95
              focus-visible:outline-white
              motion-reduce:transform-none
              motion-reduce:transition-none
            "
          >
            <UserRoundPlus size={21} aria-hidden="true" />
            Create Free Biodata
          </button>

          {/* Member Login Button */}

          <Link
            to={ROUTES.LOGIN}
            className="
              inline-flex items-center
              justify-center gap-3
              rounded-full
              border-2 border-accent/70
              bg-white/5 px-8 py-4
              text-base font-semibold
              text-white
              transition-all duration-300
              hover:-translate-y-0.5
              hover:border-accent
              hover:bg-white/10
              active:scale-95
              focus-visible:outline-white
              motion-reduce:transform-none
              motion-reduce:transition-none
            "
          >
            <LogIn size={21} aria-hidden="true" />
            Member Login
          </Link>
        </div>

        {/* Community Values */}

        <div
          className="
            mx-auto mt-12
            max-w-4xl
            border-t border-white/15
            pt-8 sm:mt-14
          "
        >
          <div
            className="
              grid grid-cols-1
              gap-7
              sm:grid-cols-3 sm:gap-0
            "
          >
            {communityValues.map((item, index) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.id}
                  className={`
                    flex flex-col
                    items-center justify-center
                    px-4
                    ${index !== 0 ? "sm:border-l sm:border-white/15" : ""}
                  `}
                >
                  <div
                    className="
                      mb-3 flex size-12
                      items-center justify-center
                      rounded-full
                      border border-accent/25
                      bg-accent/10
                      text-accent
                    "
                  >
                    <Icon size={25} strokeWidth={1.8} aria-hidden="true" />
                  </div>

                  <h2
                    className="
                      text-lg font-bold
                      text-accent sm:text-xl
                    "
                  >
                    {item.title}
                  </h2>

                  <p
                    className="
                      mt-1 text-sm
                      text-primary-light/80
                    "
                  >
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Scroll Down Button */}

        <button
          type="button"
          onClick={() => scrollToSection(SECTIONS.BIODATA)}
          aria-label="Scroll to Create Biodata section"
          className="
            mx-auto mt-9 flex
            size-11 items-center
            justify-center
            rounded-full
            border border-white/20
            text-accent
            transition-colors
            hover:border-accent
            hover:bg-white/10
            focus-visible:outline-white
          "
        >
          <ChevronDown
            size={24}
            className="animate-bounce motion-reduce:animate-none"
            aria-hidden="true"
          />
        </button>
      </div>
    </section>
  );
};

export default HeroSection;
