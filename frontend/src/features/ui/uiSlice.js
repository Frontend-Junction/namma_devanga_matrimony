import { createSlice } from "@reduxjs/toolkit";
import { SECTIONS } from "../../constants/navigation";

const initialState = {
  isMobileMenuOpen: false,
  activeSection: SECTIONS.HOME,
};

const uiSlice = createSlice({
  name: "ui",

  initialState,

  reducers: {
    toggleMobileMenu: (state) => {
      state.isMobileMenuOpen = !state.isMobileMenuOpen;
    },

    openMobileMenu: (state) => {
      state.isMobileMenuOpen = true;
    },

    closeMobileMenu: (state) => {
      state.isMobileMenuOpen = false;
    },

    setActiveSection: (state, action) => {
      state.activeSection = action.payload;
    },
  },
});

export const {
  toggleMobileMenu,
  openMobileMenu,
  closeMobileMenu,
  setActiveSection,
} = uiSlice.actions;

export const selectIsMobileMenuOpen = (state) => state.ui.isMobileMenuOpen;

export const selectActiveSection = (state) => state.ui.activeSection;

export default uiSlice.reducer;
