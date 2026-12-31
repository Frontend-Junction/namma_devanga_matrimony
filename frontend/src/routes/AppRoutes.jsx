import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import PublicLayout from "../layouts/PublicLayout";
import MemberLayout from "../layouts/MemberLayout";
import RequireAuth from "./RequireAuth";
import { Loading } from "../integration/shared";
const Home = lazy(() => import("../pages/Home/Home"));
const Login = lazy(() => import("../pages/Login/Login"));
const NotFound = lazy(() => import("../pages/NotFound/NotFound"));
const MemberPages = lazy(() => import("../integration/MemberPages"));
const AdminPortal = lazy(() => import("../integration/AdminPortal"));
const AccountRecovery = lazy(() => import("../integration/AccountRecovery"));
const ProfileForm = lazy(() => import("../integration/ProfileForm"));
export default function AppRoutes() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route
          path="/nammaDevanaga-adminDashboard/*"
          element={<AdminPortal />}
        />
        <Route
          path="/create-nammaDevanga-admin"
          element={<AdminPortal create />}
        />
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<AccountRecovery />} />
          <Route path="/reset-password" element={<AccountRecovery reset />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route element={<MemberLayout />}>
            <Route
              path="/dashboard"
              element={<MemberPages mode="dashboard" />}
            />
            <Route
              path="/dashboard/browse-profiles"
              element={<MemberPages mode="browse" />}
            />
            <Route
              path="/dashboard/matches"
              element={<MemberPages mode="matches" />}
            />
            <Route
              path="/dashboard/favorites"
              element={<MemberPages mode="favorites" />}
            />
            <Route
              path="/dashboard/interests"
              element={<MemberPages mode="interests" />}
            />
            <Route
              path="/interests"
              element={<MemberPages mode="interests" />}
            />
            <Route
              path="/dashboard/edit-biodata"
              element={
                <div className="ndm-page">
                  <ProfileForm edit />
                </div>
              }
            />
            <Route
              path="/membership-plans"
              element={<MemberPages mode="plans" />}
            />
            <Route
              path="/payments/receipt/:orderId"
              element={<MemberPages mode="receipt" />}
            />
            <Route
              path="/payment-status"
              element={<MemberPages mode="return" />}
            />
            <Route
              path="/payments/return"
              element={<MemberPages mode="return" />}
            />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
