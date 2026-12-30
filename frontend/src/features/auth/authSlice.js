import { createSlice } from "@reduxjs/toolkit";
const slice = createSlice({
  name: "auth",
  initialState: { member: null, admin: null, ready: false, error: "" },
  reducers: {
    sessionChanged(state, { payload }) {
      state.member = payload?.role === "MEMBER" ? payload : null;
      state.admin = payload?.role === "ADMIN" ? payload : null;
      state.ready = true;
      state.error = "";
    },
    sessionFailed(state, { payload }) {
      state.ready = true;
      state.error = payload;
    },
    loginSuccess(state, { payload }) {
      state.member = payload;
    },
    logout(state) {
      state.member = null;
      state.admin = null;
      state.ready = true;
    },
  },
});
export const { sessionChanged, sessionFailed, loginSuccess, logout } =
  slice.actions;
export const selectCurrentMember = (state) => state.auth.member;
export const selectIsAuthenticated = (state) => Boolean(state.auth.member);
export default slice.reducer;
