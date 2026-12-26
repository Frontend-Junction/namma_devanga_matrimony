import { Suspense } from "react";
import { Outlet } from "react-router-dom";

import Navbar from "../components/common/Navbar/Navbar";
import Footer from "../components/common/Footer/Footer";
import BackToTop from "../components/common/BackToTop/BackToTop";
const PublicLayout = () => {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1">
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

      <Footer />

      {/* Floating Back to Top Button */}

      <BackToTop scrollThreshold={400} />
    </div>
  );
};

export default PublicLayout;
