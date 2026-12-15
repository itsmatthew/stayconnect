// What a new person tells us about themselves, once (docs/specs/onboarding.md, ONB-23 to ONB-26).
// Plain TypeScript: no React or browser APIs, for the mobile app too.

/** "MM-DD": a birthday never needs a year (the same shape as the mailbox's birthdays). */
type MonthDay = string;

/** `done`: the questions were answered (or skipped) and never come back. */
export type About = { name: string; birthday?: MonthDay; places: string[]; done: boolean };

export const emptyAbout: About = { name: "", places: [], done: false };

export const NAME_MAX = 24;
export const PLACE_MAX = 40;
export const PLACES_MAX = 6;

export type AboutAction =
  | { type: "name"; text: string }
  /** Without a month and day, clears it. */
  | { type: "birthday"; month?: number; day?: number }
  | { type: "addPlace"; text: string }
  | { type: "removePlace"; place: string }
  | { type: "done" };

const tidy = (text: string, max: number) => text.replace(/\s+/g, " ").trim().slice(0, max).trim();
const pad = (n: number) => String(n).padStart(2, "0");

/** The most days a month can have: February counts its leap day, since no year is asked. */
export function daysInMonth(month: number): number {
  return month === 2 ? 29 : [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function aboutReducer(a: About, action: AboutAction): About {
  switch (action.type) {
    case "name":
      return { ...a, name: tidy(action.text, NAME_MAX) };
    case "birthday": {
      const { month, day } = action;
      const { birthday: _old, ...rest } = a;
      void _old;
      if (!month || !day || month < 1 || month > 12 || day < 1 || day > daysInMonth(month)) return rest;
      return { ...rest, birthday: `${pad(month)}-${pad(day)}` };
    }
    case "addPlace": {
      const place = tidy(action.text, PLACE_MAX);
      if (!place || a.places.length >= PLACES_MAX || a.places.some((p) => p.toLowerCase() === place.toLowerCase())) return a;
      return { ...a, places: [...a.places, place] };
    }
    case "removePlace":
      return { ...a, places: a.places.filter((p) => p !== action.place) };
    case "done":
      return { ...a, done: true };
  }
}

/** "Gainesville", "Gainesville and Atlanta", "Gainesville, Atlanta and Madrid". */
export function placesLine(places: readonly string[]): string {
  if (places.length < 2) return places[0] ?? "";
  return `${places.slice(0, -1).join(", ")} and ${places[places.length - 1]}`;
}

const validDay = (v: unknown): v is MonthDay => {
  if (typeof v !== "string" || !/^\d{2}-\d{2}$/.test(v)) return false;
  const [m, d] = v.split("-").map(Number);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(m);
};

/** What was saved, keeping what's sound. */
export function readAbout(x: unknown): About {
  if (!x || typeof x !== "object") return emptyAbout;
  const { name, birthday, places, done } = x as Record<string, unknown>;
  return {
    name: typeof name === "string" ? tidy(name, NAME_MAX) : "",
    ...(validDay(birthday) ? { birthday } : {}),
    places: Array.isArray(places) ? places.filter((p): p is string => typeof p === "string").slice(0, PLACES_MAX) : [],
    done: done === true,
  };
}

/** Ask a new person: once what's saved has been read, not yet answered, and with no circles or arriving by invite (ONB-23). */
export function shouldAsk({ loaded, about, hasCircles, invited }: { loaded: boolean; about: About; hasCircles: boolean; invited: boolean }): boolean {
  return loaded && !about.done && (!hasCircles || invited);
}

export interface AboutStore {
  load(): Promise<About>;
  save(a: About): Promise<void>;
}
