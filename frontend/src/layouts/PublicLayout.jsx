import { Suspense, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";

import Navbar from "../components/common/Navbar/Navbar";
import Footer from "../components/common/Footer/Footer";
import BackToTop from "../components/common/BackToTop/BackToTop";

import { ROUTES } from "../constants/navigation";

const PublicLayout = () => {
  const location = useLocation();

  const isLoginPage = location.pathname === ROUTES.LOGIN;

  // Scroll to top when entering the Login page
  useEffect(() => {
    if (isLoginPage) {
      window.scrollTo({
        top: 0,
        behavior: "instant",
      });
    }
  }, [isLoginPage]);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Common Navbar */}

      <Navbar />

      {/* Main Page Content */}

      <main className={`flex-1 ${isLoginPage ? "pt-20" : ""}`}>
        <Suspense
          fallback={
            <div className="flex min-h-[50vh] items-center justify-center">
              <div
                className="
                  size-10 animate-spin rounded-full
                  border-4 border-primary/20
                  border-t-primary
                "
                role="status"
                aria-label="Loading page"
              />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      {/* Footer and Back to Top - Hide on Login Page */}

      {!isLoginPage && (
        <>
          <Footer />

          <BackToTop scrollThreshold={400} />
        </>
      )}
    </div>
  );
};

export default PublicLayout;
