export type Preferences = { theme: "light" | "dark" | "paper"; fontSize: number; lineHeight: number };
export type GuestPosition = { chapterId: string; number: number; textPosition: number; audioPositionSeconds: number };
type GuestReading = GuestPosition & { slug: string; title: string; updatedAt: string };
export type GuestHistoryEntry = GuestReading & { id: string };

export const defaultPreferences: Preferences = { theme: "light", fontSize: 18, lineHeight: 1.8 };
const preferenceKey = "duaweb-story-guest-preferences";
const positionPrefix = "duaweb-story-guest-progress:";
const positionKey = (storyId: string) => positionPrefix + storyId;

function read(key: string) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch { return null; }
}

export function guestPreferences(): Preferences {
  const raw = read(preferenceKey);
  const theme = raw?.theme;
  if (!["light", "dark", "paper"].includes(theme) || !Number.isInteger(raw?.fontSize) ||
      raw.fontSize < 14 || raw.fontSize > 32 || typeof raw.lineHeight !== "number" ||
      raw.lineHeight < 1.2 || raw.lineHeight > 2.5) return defaultPreferences;
  return { theme, fontSize: raw.fontSize, lineHeight: raw.lineHeight };
}

export function guestPosition(storyId: string): GuestPosition | null {
  const value = read(positionKey(storyId));
  return value && /^[0-9a-f]{24}$/i.test(value.chapterId ?? "") && typeof value.number === "number" &&
    Number.isFinite(value.number) && Number(value.number.toFixed(3)) === value.number &&
    value.number > 0 && typeof value.textPosition === "number" && value.textPosition >= 0 && value.textPosition <= 1
    ? { chapterId: value.chapterId, number: value.number, textPosition: value.textPosition,
      audioPositionSeconds: typeof value.audioPositionSeconds === "number" && Number.isFinite(value.audioPositionSeconds)
        ? Math.max(0, value.audioPositionSeconds) : 0 } : null;
}

export function storeGuestPreferences(value: Preferences) {
  localStorage.setItem(preferenceKey, JSON.stringify(value));
}

export function storeGuestPosition(storyId: string, value: GuestReading) {
  localStorage.setItem(positionKey(storyId), JSON.stringify(value));
}

function savedKeys() {
  return Object.keys(localStorage).filter((key) => key.startsWith(positionPrefix) &&
    /^[0-9a-f]{24}$/i.test(key.slice(positionPrefix.length)));
}

export function guestHistory(limit = 50): GuestHistoryEntry[] {
  try {
    return savedKeys().flatMap((key) => {
      const id = key.slice(positionPrefix.length);
      const progress = guestPosition(id);
      const details = read(key);
      return progress && typeof details.slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(details.slug) &&
        typeof details.title === "string" && typeof details.updatedAt === "string" && Number.isFinite(Date.parse(details.updatedAt))
        ? [{ ...progress, id, slug: details.slug, title: details.title, updatedAt: details.updatedAt }] : [];
    }).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)).slice(0, limit);
  } catch { return []; }
}

export function removeGuestHistory(id?: string) {
  for (const key of id ? [positionKey(id)] : savedKeys()) localStorage.removeItem(key);
}
