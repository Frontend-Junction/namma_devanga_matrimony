import { createSlice } from "@reduxjs/toolkit";
import { logout } from "../../auth/authSlice";
import { freshCriteria } from "./searchOptions";
import { changeCriterion, sanitizeCriteria } from "./searchUtils";

const freshState = () => ({
  memberId: null,
  criteria: freshCriteria(),
  appliedCriteria: null,
});

const browseSearchSlice = createSlice({
  name: "browseSearch",
  initialState: freshState(),
  reducers: {
    restoreSearch(state, { payload }) {
      if (state.memberId === payload.memberId) return;
      state.memberId = payload.memberId;
      state.criteria = sanitizeCriteria(payload.criteria);
      state.appliedCriteria = payload.criteria == null ? null : sanitizeCriteria(payload.criteria);
    },
    updateSearchField(state, { payload }) {
      state.criteria = changeCriterion(state.criteria, payload.name, payload.value);
    },
    applySearch(state) {
      // Redux state contains only serializable values; storage happens in service.
      const clean = sanitizeCriteria(state.criteria);
      state.criteria = clean;
      state.appliedCriteria = { ...clean };
    },
    resetSearch(state) {
      state.criteria = freshCriteria();
      state.appliedCriteria = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(logout, () => freshState());
  },
});

export const { restoreSearch, updateSearchField, applySearch, resetSearch } = browseSearchSlice.actions;
export const selectBrowseSearch = (state) => state.browseSearch;
export default browseSearchSlice.reducer;
