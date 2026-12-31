import { configureStore } from "@reduxjs/toolkit";
import uiReducer from "../features/ui/uiSlice";
import authReducer, { sessionChanged } from "../features/auth/authSlice";
import biodataDraftReducer, { clearDraft } from "../features/biodata/biodataDraftSlice";
import { attachDraftPersistence, browserDraftStorage, readDraft } from "../features/biodata/draftStorage";
import { onSessionChange } from "../services/api";

const draftStorage = browserDraftStorage();
export const store = configureStore({
  reducer: { ui: uiReducer, auth: authReducer, biodataDraft: biodataDraftReducer },
  preloadedState: { biodataDraft: { values: readDraft(draftStorage) } },
  devTools: import.meta.env.DEV,
});
attachDraftPersistence(store, draftStorage);
onSessionChange((user) => {
  // Never carry an abandoned public registration draft into an authenticated session.
  if (user?.role === "MEMBER" || user?.role === "ADMIN") store.dispatch(clearDraft());
  store.dispatch(sessionChanged(user));
});
