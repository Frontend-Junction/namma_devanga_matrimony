import { createSlice } from "@reduxjs/toolkit";
import { sanitizeDraft } from "./draftStorage.js";

const biodataDraftSlice = createSlice({
  name: "biodataDraft",
  initialState: { values: {} },
  reducers: {
    replaceDraft: {
      // Filter before the action is created: secrets never enter Redux actions,
      // state snapshots or DevTools history.
      prepare(values) { return { payload: sanitizeDraft(values) }; },
      reducer(state, action) { state.values = action.payload; },
    },
    clearDraft(state) { state.values = {}; },
  },
});

export const { replaceDraft, clearDraft } = biodataDraftSlice.actions;
export const selectDraftValues = (state) => state.biodataDraft.values;
export default biodataDraftSlice.reducer;
