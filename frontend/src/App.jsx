import { useEffect } from "react";
import { useDispatch } from "react-redux";
import AppRoutes from "./routes/AppRoutes";
import { restoreSession } from "./services/api";
import { sessionFailed } from "./features/auth/authSlice";
import "./integration/integration.css";
export default function App() {
  const dispatch = useDispatch();
  useEffect(() => {
    restoreSession().catch((e) => dispatch(sessionFailed(e.message)));
  }, [dispatch]);
  return <AppRoutes />;
}
