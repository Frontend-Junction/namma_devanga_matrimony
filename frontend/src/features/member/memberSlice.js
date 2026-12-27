import { createSlice } from "@reduxjs/toolkit";
import { logout } from "../auth/authSlice";
import { createDemoProfile, DEMO_CANDIDATES } from "./memberData";

const initialState = () => ({
  profile: createDemoProfile(),
  favoriteIds: [],
  interestIds: [],
});

const validCandidate = (id) => DEMO_CANDIDATES.some((item) => item.id === id);

const memberSlice = createSlice({
  name: "member",
  initialState: initialState(),
  reducers: {
    saveMemberProfile(state, { payload }) {
      state.profile.values = payload.values;
      state.profile.photos = payload.photos;
      state.profile.primaryPhotoId = payload.primaryPhotoId;
    },
    toggleFavorite(state, { payload: id }) {
      if (!validCandidate(id)) return;
      state.favoriteIds = state.favoriteIds.includes(id)
        ? state.favoriteIds.filter((item) => item !== id)
        : [...state.favoriteIds, id];
    },
    toggleInterest(state, { payload: id }) {
      if (!validCandidate(id)) return;
      state.interestIds = state.interestIds.includes(id)
        ? state.interestIds.filter((item) => item !== id)
        : [...state.interestIds, id];
    },
  },
  extraReducers: (builder) => builder.addCase(logout, () => initialState()),
});

export const { saveMemberProfile, toggleFavorite, toggleInterest } = memberSlice.actions;
export const selectMemberProfile = (state) => state.member.profile;
export const selectFavoriteIds = (state) => state.member.favoriteIds;
export const selectInterestIds = (state) => state.member.interestIds;
export default memberSlice.reducer;
