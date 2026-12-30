import { configureStore } from "@reduxjs/toolkit";
import uiReducer from "../features/ui/uiSlice";
import authReducer, { sessionChanged } from "../features/auth/authSlice";
import { onSessionChange } from "../services/api";
export const store = configureStore({
  reducer: { ui: uiReducer, auth: authReducer },
});
onSessionChange((user) => store.dispatch(sessionChanged(user)));
