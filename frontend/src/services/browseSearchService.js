import { sanitizeCriteria } from "../features/member/search/searchUtils.js";

const keyFor = (memberId) => `namma_devanga_demo_browse_search_v1:${encodeURIComponent(memberId)}`;

// Adapter is intentionally replaceable with a member-scoped backend API.
// Only criteria are saved, not profile records, photos, IDs of search results
// or credentials. In production the server must identify the logged-in member.
export function createSearchStorage(storage) {
  return {
    load(memberId) {
      if (!memberId || !storage) return null;
      try {
        const value = storage.getItem(keyFor(memberId));
        return value ? sanitizeCriteria(JSON.parse(value)) : null;
      } catch { return null; }
    },
    save(memberId, criteria) {
      if (!memberId || !storage) return false;
      try {
        storage.setItem(keyFor(memberId), JSON.stringify(sanitizeCriteria(criteria)));
        return true;
      } catch { return false; }
    },
    clear(memberId) {
      if (!memberId || !storage) return false;
      try {
        storage.removeItem(keyFor(memberId));
        return true;
      } catch { return false; }
    },
  };
}

function demoStorage() {
  try {
    return createSearchStorage(import.meta.env?.DEV ? window.localStorage : null);
  } catch {
    return createSearchStorage(null);
  }
}

export const loadSavedCriteria = (memberId) => demoStorage().load(memberId);
export const saveCriteria = (memberId, criteria) => demoStorage().save(memberId, criteria);
export const clearSavedCriteria = (memberId) => demoStorage().clear(memberId);
