import { Suspense } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { Loading, ErrorNotice } from "../integration/shared";
import { restoreSession } from "../services/api";
import { useDispatch } from "react-redux";
import { sessionFailed } from "../features/auth/authSlice";
export default function RequireAuth() {
  const { ready, member, error } = useSelector((s) => s.auth);
  const location = useLocation(),
    dispatch = useDispatch();
  if (!ready) return <Loading />;
  if (error)
    return (
      <div className="ndm-page">
        <ErrorNotice error={error} />
        <button
          className="ndm-btn"
          onClick={() =>
            restoreSession().catch((e) => dispatch(sessionFailed(e.message)))
          }
        >
          Retry
        </button>
      </div>
    );
  if (!member)
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  return (
    <Suspense fallback={<Loading />}>
      <Outlet />
    </Suspense>
  );
}
