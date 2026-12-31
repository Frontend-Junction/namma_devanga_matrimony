import test from "node:test";
import assert from "node:assert/strict";
import { configureStore } from "@reduxjs/toolkit";
import reducer, { clearDraft, replaceDraft } from "../src/features/biodata/biodataDraftSlice.js";
import {
  BIODATA_DRAFT_KEY, DRAFT_MAX_AGE_MS, sanitizeDraft, readDraft, writeDraft, attachDraftPersistence
} from "../src/features/biodata/draftStorage.js";
import { activeSectionFor, sectionFromHash, sectionHash } from "../src/utils/sectionNavigation.js";

function storageMock() {
  const values = new Map();
  return {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}
const ordinary = {
  fullName: "Fictional Applicant",
  dateOfBirth: "1995-01-01",
  timeOfBirth: "unknown",
  nativeState: 10,
  nativeDistrict: 20,
  email: "test@example.invalid",
  mobile: "9876543210",
  alternateContactNumber: "alternate",
  languages: [1, 2],
  languagesOther: "Other language",
  education: 4,
  course: 5,
  employmentSector: 2,
  annualIncome: 3,
  fatherBedagu: "Test",
  motherBedagu: "Test",
  familyAbout: "A fictional family",
  partnerQualifications: [5, 6],
  partnerCourses: [10, 11],
  partnerExpectations: "Test expectations",
};
const secrets = {
  password: "unique-secret-password",
  confirmPassword: "unique-secret-password",
  mobileOtp: "123456",
  emailOtp: "654321",
  registrationToken: "registration-secret",
  token: "secret-session-token",
  verified: true,
  mobileVerified: true,
  emailVerified: true,
  photos: [{ data: "private-photo-data" }],
  consent: true,
  otp: "123456",
};

function newStore(storage) {
  const store = configureStore({
    reducer: { biodataDraft: reducer },
    preloadedState: { biodataDraft: { values: readDraft(storage) } },
    devTools: false,
  });
  attachDraftPersistence(store, storage);
  return store;
}

test("Redux action sanitizes before it reaches middleware or devtools", () => {
  const action = replaceDraft({ ...ordinary, ...secrets });
  assert.deepEqual(action.payload, ordinary);
  assert.deepEqual(sanitizeDraft({ ...ordinary, ...secrets }), ordinary);
});

test("Redux auto-save is synchronous and another store restores all five-step fields", () => {
  const storage = storageMock();
  const store = newStore(storage);
  store.dispatch(replaceDraft({ ...ordinary, ...secrets }));
  assert.deepEqual(store.getState().biodataDraft.values, ordinary);
  assert.deepEqual(newStore(storage).getState().biodataDraft.values, ordinary);
  const saved = storage.getItem(BIODATA_DRAFT_KEY);
  for (const key of Object.keys(secrets)) assert.equal(Object.hasOwn(JSON.parse(saved).values, key), false);
  assert.doesNotMatch(saved, /unique-secret-password|registration-secret|private-photo-data/);
});

test("multiple updates replace the latest draft, preserving partially entered text", () => {
  const storage = storageMock(), store = newStore(storage);
  store.dispatch(replaceDraft({ fullName: "Part", email: "not-complete@" }));
  store.dispatch(replaceDraft({ fullName: "Partial name", email: "not-complete@" }));
  assert.deepEqual(readDraft(storage), { fullName: "Partial name", email: "not-complete@" });
});

test("clear removes Redux draft and storage; hydration remains empty", () => {
  const storage = storageMock(), store = newStore(storage);
  store.dispatch(replaceDraft(ordinary));
  store.dispatch(clearDraft());
  assert.equal(storage.getItem(BIODATA_DRAFT_KEY), null);
  assert.deepEqual(newStore(storage).getState().biodataDraft.values, {});
});

test("a different tab storage does not load an unrelated draft", () => {
  const first = storageMock(), independent = storageMock();
  writeDraft(first, ordinary);
  assert.deepEqual(readDraft(independent), {});
});

test("expired or invalid saved drafts are discarded", () => {
  const storage = storageMock();
  writeDraft(storage, ordinary, 1000);
  assert.deepEqual(readDraft(storage, 1000 + DRAFT_MAX_AGE_MS - 1), ordinary);
  assert.deepEqual(readDraft(storage, 1000 + DRAFT_MAX_AGE_MS), {});
  assert.equal(storage.getItem(BIODATA_DRAFT_KEY), null);
  storage.setItem(BIODATA_DRAFT_KEY, "{");
  assert.deepEqual(readDraft(storage), {});
  assert.equal(storage.getItem(BIODATA_DRAFT_KEY), null);
});

test("unknown values and objects in tampered storage are never restored", () => {
  const storage = storageMock(), savedAt = Date.now();
  storage.setItem(BIODATA_DRAFT_KEY, JSON.stringify({
    version: 1, savedAt, values: { ...ordinary, ...secrets, caste: "../../unintended", languages: [1, { nested: "secret" }, "../../unintended", 2] }
  }));
  assert.deepEqual(readDraft(storage), ordinary);
  assert.deepEqual(JSON.parse(storage.getItem(BIODATA_DRAFT_KEY)).values, ordinary);
  assert.equal(JSON.parse(storage.getItem(BIODATA_DRAFT_KEY)).savedAt, savedAt);
});

test("unavailable or blocked browser storage does not interrupt entry", () => {
  const blocked = { getItem() { throw Error("unavailable"); }, setItem() { throw Error("unavailable"); }, removeItem() { throw Error("unavailable"); } };
  const store = newStore(blocked);
  assert.deepEqual(store.getState().biodataDraft.values, {});
  store.dispatch(replaceDraft({fullName: "Still editable"}));
  assert.equal(store.getState().biodataDraft.values.fullName, "Still editable");
  store.dispatch(clearDraft());
  assert.deepEqual(store.getState().biodataDraft.values, {});
});

test("navigation hash mapping rejects unknown or malformed fragments", () => {
  for (const id of ["home", "create-biodata", "about", "contact"]) {
    assert.equal(sectionFromHash(sectionHash(id)), id);
  }
  for (const hash of ["", "#missing", "#%ZZ", "#__proto__"]) assert.equal(sectionFromHash(hash), null);
});

test("manual scroll selects the visible section using the sticky header height", () => {
  const view = { navHeight: 110, viewportHeight: 900, atBottom: false };
  const list = [
    { id: "home", top: -600 },
    { id: "create-biodata", top: 109 },
    { id: "about", top: 2400 },
    { id: "contact", top: 3400 },
  ];
  assert.equal(activeSectionFor(list, view), "create-biodata");
  assert.equal(activeSectionFor(list.map((s) => ({ ...s, top: s.top - 2300 })), view), "about");
  assert.equal(activeSectionFor(list, { ...view, atBottom: true }), "contact");
  assert.equal(activeSectionFor(list.filter((s) => s.id !== "create-biodata"), view), "home");
  assert.equal(activeSectionFor([], view), null);
});
