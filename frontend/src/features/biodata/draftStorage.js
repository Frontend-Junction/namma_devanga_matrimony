// The public form only. All data is scoped to the current tab's browsing session.
// No auth data, verification information, passwords, uploaded files or consent.
import { sections } from "../../integration/profileSchema.js";

export const BIODATA_DRAFT_KEY = "ndm.biodata-draft.v1";
export const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const VERSION = 1;
const limits = new Map();
for (const spec of sections.flat()) {
  limits.set(spec.key, spec.kind === "masterList" ? "list" : spec.kind === "master" ? "id" : "scalar");
  if (spec.other) limits.set(spec.key + "Other", "scalar");
}
limits.set("languages", "list");
limits.set("languagesOther", "scalar");
limits.set("email", "scalar");
limits.set("mobile", "scalar");

function scalar(value) {
  if (typeof value === "string") return value.slice(0, 4096);
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return undefined;
}

function masterId(value) {
  if (value === "") return value;
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) return value;
  if (typeof value === "string" && /^[1-9]\d{0,18}$/.test(value)) return value;
  return undefined;
}

export function sanitizeDraft(values) {
  if (!values || typeof values !== "object" || Array.isArray(values)) return {};
  const result = {};
  for (const [key, kind] of limits) {
    if (!Object.hasOwn(values, key)) continue;
    const value = values[key];
    if (kind === "list") {
      if (Array.isArray(value))
        result[key] = value.slice(0, 60).map(masterId).filter((v) => v !== undefined && v !== "");
    } else {
      const safe = kind === "id" ? masterId(value) : scalar(value);
      if (safe !== undefined) result[key] = safe;
    }
  }
  return result;
}

export function browserDraftStorage() {
  // Disabled storage, private browsing policies or SSR must not break the form.
  try { return globalThis.window?.sessionStorage ?? null; }
  catch { return null; }
}

export function readDraft(storage, now = Date.now()) {
  try {
    if (!storage) return {};
    const raw = storage.getItem(BIODATA_DRAFT_KEY);
    if (!raw) return {};
    const saved = JSON.parse(raw);
    if (saved?.version !== VERSION || !Number.isFinite(saved.savedAt) ||
        saved.savedAt > now || now - saved.savedAt >= DRAFT_MAX_AGE_MS ||
        !saved.values || typeof saved.values !== "object" || Array.isArray(saved.values)) {
      storage.removeItem(BIODATA_DRAFT_KEY);
      return {};
    }
    const safe = sanitizeDraft(saved.values);
    // Remove unrecognized/sensitive keys even if storage was manually modified.
    if (!Object.keys(safe).length) storage.removeItem(BIODATA_DRAFT_KEY);
    else if (JSON.stringify(safe) !== JSON.stringify(saved.values))
      storage.setItem(BIODATA_DRAFT_KEY, JSON.stringify({ version: VERSION, savedAt: saved.savedAt, values: safe }));
    return safe;
  } catch {
    try { storage?.removeItem(BIODATA_DRAFT_KEY); } catch { /* storage unavailable */ }
    return {};
  }
}

export function writeDraft(storage, values, now = Date.now()) {
  try {
    if (!storage) return false;
    const safe = sanitizeDraft(values);
    if (!Object.keys(safe).length) storage.removeItem(BIODATA_DRAFT_KEY);
    else storage.setItem(BIODATA_DRAFT_KEY, JSON.stringify({ version: VERSION, savedAt: now, values: safe }));
    return true;
  } catch {
    return false;
  }
}

export function attachDraftPersistence(store, storage) {
  let previous = store.getState().biodataDraft.values;
  return store.subscribe(() => {
    const next = store.getState().biodataDraft.values;
    if (next === previous) return;
    previous = next;
    // Synchronous write: an immediate refresh after typing retains the update.
    writeDraft(storage, next);
  });
}
