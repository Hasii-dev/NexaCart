export const GUEST_RECENTLY_VIEWED_KEY = "nexacart_guest_recently_viewed_v1";
const MAX_RECENTLY_VIEWED = 8;

function normalizeProductIds(values) {
  if (!Array.isArray(values)) return [];
  const ids = [];
  const seen = new Set();
  for (const value of values) {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id < 1 || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length === MAX_RECENTLY_VIEWED) break;
  }
  return ids;
}

export function getGuestRecentlyViewed() {
  if (typeof window === "undefined") return [];
  try {
    const stored = window.localStorage.getItem(GUEST_RECENTLY_VIEWED_KEY);
    return normalizeProductIds(stored ? JSON.parse(stored) : []);
  } catch {
    return [];
  }
}

export function recordGuestProductView(productId) {
  const id = Number(productId);
  if (!Number.isSafeInteger(id) || id < 1) return getGuestRecentlyViewed();
  const updated = [id, ...getGuestRecentlyViewed().filter((viewedId) => viewedId !== id)]
    .slice(0, MAX_RECENTLY_VIEWED);
  if (typeof window === "undefined") return updated;
  try {
    window.localStorage.setItem(GUEST_RECENTLY_VIEWED_KEY, JSON.stringify(updated));
  } catch {
    // Browsing history stays optional when localStorage is unavailable or full.
  }
  return updated;
}

export function clearGuestRecentlyViewed() {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.removeItem(GUEST_RECENTLY_VIEWED_KEY);
    return true;
  } catch {
    return false;
  }
}
