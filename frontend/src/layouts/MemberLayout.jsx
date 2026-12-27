import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import MemberNavbar from "../components/common/MemberNavbar/MemberNavbar";

export default function MemberLayout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [pathname]);
  return (
    <div className="min-h-screen bg-cream">
      <MemberNavbar />
      <main className="min-h-screen pt-20">
        <Outlet />
      </main>
    </div>
  );
}
