import { createSlice } from "@reduxjs/toolkit";

import { restoreDemoMember } from "./demoAuth";

const initialState = {
  member: restoreDemoMember(),
};

const authSlice = createSlice({
  name: "auth",

  initialState,

  reducers: {
    loginSuccess: (state, action) => {
      state.member = action.payload;
    },

    logout: (state) => {
      state.member = null;
    },
  },
});

export const { loginSuccess, logout } = authSlice.actions;

// Selectors
export const selectCurrentMember = (state) => state.auth.member;

export const selectIsAuthenticated = (state) => Boolean(state.auth.member);

export default authSlice.reducer;
