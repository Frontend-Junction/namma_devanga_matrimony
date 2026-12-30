import { Navigate, useLocation } from "react-router-dom";

import HeroSection from "./sections/HeroSection";
import FeaturesSection from "./sections/FeaturesSection";
import BiodataSection from "./sections/BiodataSection";
import AboutSection from "./sections/AboutSection";
import ContactSection from "./sections/ContactSection";

import useActiveSection from "../../hooks/useActiveSection";

import { useAppSelector } from "../../hooks/useRedux";

import { selectIsAuthenticated } from "../../features/auth/authSlice";

import { ROUTES, SECTIONS } from "../../constants/navigation";

const Home = () => {
  const location = useLocation();

  // Check whether the member is logged in

  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const authReady = useAppSelector((s) => s.auth.ready);

  // Handles hash navigation, browser refresh,
  // smooth scrolling and active section highlighting.

  useActiveSection();

  // Redirect authenticated members to Edit Biodata
  // if they attempt to access Create Biodata directly.

  if (isAuthenticated && location.hash === `#${SECTIONS.BIODATA}`) {
    return <Navigate to={ROUTES.EDIT_BIODATA} replace />;
  }

  return (
    <>
      <HeroSection />

      <FeaturesSection />

      {/* Create Biodata - Only for public visitors */}

      {authReady && !isAuthenticated && <BiodataSection />}

      <AboutSection />

      <ContactSection />
    </>
  );
};

export default Home;
