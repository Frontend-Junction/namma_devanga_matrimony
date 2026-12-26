import { createSlice } from "@reduxjs/toolkit";
import { INITIAL_VALUES } from "./biodataOptions.js";

const newState = () => ({
  values: { ...INITIAL_VALUES, languages: [] },
  step: 0,
});

const biodataSlice = createSlice({
  name: "biodata",
  initialState: newState(),
  reducers: {
    updateField(state, action) {
      const { name, value } = action.payload;
      if (Object.hasOwn(INITIAL_VALUES, name)) {
        state.values[name] = value;
      }
    },
    setStep(state, action) {
      if (Number.isInteger(action.payload) && action.payload >= 0 && action.payload < 5) {
        state.step = action.payload;
      }
    },
    resetBiodata: () => newState(),
  },
});

export const { updateField, setStep, resetBiodata } = biodataSlice.actions;
export const selectBiodataValues = (state) => state.biodata.values;
export const selectBiodataStep = (state) => state.biodata.step;
export default biodataSlice.reducer;
