import { lazy } from "react";
import { Routes, Route } from "react-router-dom";

import PublicLayout from "../layouts/PublicLayout";
import { ROUTES } from "../constants/navigation";

const Home = lazy(() =>
  import("../pages/Home/Home")
);

const MemberLogin = lazy(() =>
  import("../pages/Login/MemberLogin")
);

const NotFound = lazy(() =>
  import("../pages/NotFound/NotFound")
);

const AppRoutes = () => {
  return (
    <Routes>

      <Route element={<PublicLayout />}>

        <Route
          index
          element={<Home />}
        />

        <Route
          path={ROUTES.LOGIN}
          element={<MemberLogin />}
        />

        <Route
          path="*"
          element={<NotFound />}
        />

      </Route>

    </Routes>
  );
};

export default AppRoutes;