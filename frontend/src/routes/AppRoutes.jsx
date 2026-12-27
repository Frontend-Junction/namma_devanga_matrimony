import { lazy } from "react";
import { Routes, Route } from "react-router-dom";

import PublicLayout from "../layouts/PublicLayout";
import MemberLayout from "../layouts/MemberLayout";
import RequireAuth from "./RequireAuth";

import { ROUTES } from "../constants/navigation";

// Public Pages

const Home = lazy(() => import("../pages/Home/Home"));

const Login = lazy(() => import("../pages/Login/Login"));

const NotFound = lazy(() => import("../pages/NotFound/NotFound"));

// Member Pages

const Dashboard = lazy(() => import("../pages/Dashboard/Dashboard"));

const BrowseProfiles = lazy(
  () => import("../pages/BrowseProfiles/BrowseProfiles"),
);

const MemberProfiles = lazy(
  () => import("../pages/MemberProfiles/MemberProfiles"),
);

const EditBiodata = lazy(() => import("../pages/EditBiodata/EditBiodata"));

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
        <Route element={<MemberLayout />}>
          {/* My Dashboard */}

          <Route path={ROUTES.DASHBOARD} element={<Dashboard />} />

          {/* New Browse Profiles Page */}

          <Route path={ROUTES.BROWSE_PROFILES} element={<BrowseProfiles />} />

          {/* Matches */}

          <Route
            path={ROUTES.MATCHES}
            element={<MemberProfiles key="matches" mode="matches" />}
          />

          {/* Favorites */}

          <Route
            path={ROUTES.FAVORITES}
            element={<MemberProfiles key="favorites" mode="favorites" />}
          />

          {/* Interests */}

          <Route
            path={ROUTES.INTERESTS}
            element={<MemberProfiles key="interests" mode="interests" />}
          />

          {/* Edit Biodata */}

          <Route path={ROUTES.EDIT_BIODATA} element={<EditBiodata />} />
        </Route>
      </Route>
    </Routes>
  );
};

export default AppRoutes;
