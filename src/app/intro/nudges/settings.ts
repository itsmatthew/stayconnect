// Nudges & check-ins settings (docs/specs/nudges.md, NUDGE-2 to NUDGE-5, NUDGE-7). Plain TypeScript.

import type { Ring } from "@/components/circle/types";

/** `people`: your check-in people, by friend id. `reachOut`: reach-out nudges every 10 to 15 days (NUDGE-4). */
export type NudgeSettings = { people: string[]; sunday: boolean; reachOut: boolean; quiet: boolean };

export const defaultSettings: NudgeSettings = { people: [], sunday: true, reachOut: true, quiet: true };

export type SettingsAction =
  | { type: "person"; id: string }
  | { type: "sunday"; on: boolean }
  | { type: "reachOut"; on: boolean }
  | { type: "quiet"; on: boolean }
  | { type: "load"; settings: NudgeSettings };

export function settingsReducer(s: NudgeSettings, a: SettingsAction): NudgeSettings {
  switch (a.type) {
    case "person":
      return { ...s, people: s.people.includes(a.id) ? s.people.filter((p) => p !== a.id) : [...s.people, a.id] };
    case "sunday":
      return { ...s, sunday: a.on };
    case "reachOut":
      return { ...s, reachOut: a.on };
    case "quiet":
      return { ...s, quiet: a.on };
    case "load":
      return a.settings;
  }
}

export function pickNote(n: number): string {
  if (n === 0) return "Nobody picked yet. Two to four works best.";
  return `${n} ${n === 1 ? "person" : "people"} picked. Two to four works best.`;
}

export const REACH_NOTES = {
  off: "No nudges to reach out. Your Sunday check-in still comes.",
  on: "Every 10 to 15 days, at a random time: three people and an idea for reaching out. A nudge never means anything about anyone.",
} as const;

const RING_ORDER: readonly Ring[] = ["nest", "branches", "bloom"];

/** Faces for picking: nest, branches, bloom, then everyone not placed, each group in the order given. */
export function orderPeople<F extends { id: string }>(friends: readonly F[], placements: Readonly<Record<string, Ring | undefined>>): F[] {
  const rank = (f: F) => {
    const r = placements[f.id];
    return r ? RING_ORDER.indexOf(r) : RING_ORDER.length;
  };
  return friends.map((f, i) => ({ f, i })).sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i).map((x) => x.f);
}

export function validSettings(x: unknown): x is NudgeSettings {
  if (!x || typeof x !== "object") return false;
  const s = x as Record<string, unknown>;
  return (
    Array.isArray(s.people) &&
    s.people.every((p) => typeof p === "string") &&
    typeof s.sunday === "boolean" &&
    typeof s.reachOut === "boolean" &&
    typeof s.quiet === "boolean"
  );
}

/** Settings saved before reach-out nudges were on or off: "1 a week" or "2 a week" is on, "off" stays off (NUDGE-4). */
export function migrateSettings(x: unknown): unknown {
  if (!x || typeof x !== "object") return x;
  const { perWeek, ...rest } = x as Record<string, unknown>;
  if ("reachOut" in rest || typeof perWeek !== "number") return x;
  return { ...rest, reachOut: perWeek !== 0 };
}
