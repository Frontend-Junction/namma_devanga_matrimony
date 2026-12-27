import { Suspense } from "react";

import { Navigate, Outlet } from "react-router-dom";

import { useAppSelector } from "../hooks/useRedux";

import { selectIsAuthenticated } from "../features/auth/authSlice";

import { ROUTES } from "../constants/navigation";

const RequireAuth = () => {
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div
            className="
              size-10 animate-spin rounded-full
              border-4 border-primary/20
              border-t-primary
            "
            role="status"
            aria-label="Loading dashboard"
          />
        </div>
      }
    >
      <Outlet />
    </Suspense>
  );
};

export default RequireAuth;
