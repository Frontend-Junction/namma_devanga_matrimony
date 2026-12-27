import { lazy } from "react";
import { Routes, Route } from "react-router-dom";

import PublicLayout from "../layouts/PublicLayout";

import RequireAuth from "./RequireAuth";

import { ROUTES } from "../constants/navigation";

// Public Pages

const Home = lazy(() => import("../pages/Home/Home"));

const Login = lazy(() => import("../pages/Login/Login"));

const NotFound = lazy(() => import("../pages/NotFound/NotFound"));

// Authenticated Member Pages

const Dashboard = lazy(() => import("../pages/Dashboard/Dashboard"));

const AppRoutes = () => {
  return (
    <Routes>
      {/* Public Routes */}

      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />

        <Route path={ROUTES.LOGIN} element={<Login />} />

        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Protected Member Routes */}

      <Route element={<RequireAuth />}>
        <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />
      </Route>
    </Routes>
  );
};

export default AppRoutes;
