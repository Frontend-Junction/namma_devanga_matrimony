import { configureStore } from "@reduxjs/toolkit";

import uiReducer from "../features/ui/uiSlice";
import biodataReducer from "../features/biodata/biodataSlice";
import memberReducer from "../features/member/memberSlice";
import {
  loadBiodataDraft,
  saveBiodataDraft,
} from "../features/biodata/biodataDraft";
import browseSearchReducer from "../features/member/search/browseSearchSlice";
import authReducer from "../features/auth/authSlice";
// Load previously saved biodata

const savedBiodata = loadBiodataDraft();

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    biodata: biodataReducer,
    auth: authReducer,
    member: memberReducer,
    browseSearch: browseSearchReducer,
  },

  preloadedState: savedBiodata
    ? {
        biodata: savedBiodata,
      }
    : undefined,
});

// Track previous biodata state

let previousBiodata = store.getState().biodata;

// Automatically persist biodata when Redux changes

const unsubscribe = store.subscribe(() => {
  const currentBiodata = store.getState().biodata;

  if (currentBiodata !== previousBiodata) {
    previousBiodata = currentBiodata;

    saveBiodataDraft(currentBiodata);
  }
});

// Clean up the subscription during Vite HMR

if (import.meta.hot) {
  import.meta.hot.dispose(unsubscribe);
}
