import HeroSection from "./sections/HeroSection";
import FeaturesSection from "./sections/FeaturesSection";
import BiodataSection from "./sections/BiodataSection";
import AboutSection from "./sections/AboutSection";
import ContactSection from "./sections/ContactSection";

import useActiveSection from "../../hooks/useActiveSection";

const Home = () => {
  // Handles hash navigation, browser refresh,
  // smooth scrolling and active section highlighting.

  useActiveSection();

  return (
    <>
      <HeroSection />

      <FeaturesSection />

      <BiodataSection />

      <AboutSection />

      <ContactSection />
    </>
  );
};

export default Home;
