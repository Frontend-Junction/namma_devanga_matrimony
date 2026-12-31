import { NAVIGATION_LINKS, SECTIONS } from "../constants/navigation.js";

const known = new Set(NAVIGATION_LINKS.map(({ id }) => id));
export const sectionHash = (id) => "#" + encodeURIComponent(id);

export function sectionFromHash(hash) {
  try {
    const id = decodeURIComponent((hash || "").replace(/^#/, ""));
    return known.has(id) ? id : null;
  } catch { return null; }
}

// Geometry-only helper, shared by the scroll handler and unit tests.
export function activeSectionFor(sections, { navHeight, viewportHeight, atBottom }) {
  if (!sections.length) return null;
  if (atBottom && sections.some(({ id }) => id === SECTIONS.CONTACT))
    return SECTIONS.CONTACT;
  const point = navHeight + Math.min(120, Math.max(0, (viewportHeight - navHeight) * 0.25));
  let active = sections[0].id;
  for (const { id, top } of sections)
    if (top <= point) active = id;
  return active;
}
