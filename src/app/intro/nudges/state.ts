// Everything nudges keep: your settings and what has already shown (docs/specs/nudges.md, NUDGE-7, NUDGE-17). Plain TypeScript.

import { isMood, type Mood } from "./check-in";
import { emptyLog, type NudgeLog } from "./schedule";
import { defaultSettings, migrateSettings, settingsReducer, validSettings, type NudgeSettings, type SettingsAction } from "./settings";
import type { MyStarters } from "./themes";

/** `starters`: your own words for a starter, by friend (NUDGE-19). */
export type NudgeState = { settings: NudgeSettings; log: NudgeLog; starters: MyStarters };
export const emptyNudges: NudgeState = { settings: defaultSettings, log: emptyLog, starters: {} };

export type NudgeAction =
  | SettingsAction
  /** Nudges loaded for the first time: the first reach-out is counted from here. */
  | { type: "start"; at: number }
  /** A reach-out nudge showed: the next is counted from here, with the next theme. */
  | { type: "reached"; at: number }
  /** You sent a starter: if you changed its words, they replace it for this friend. */
  | { type: "starter"; friendId: string; base: string; text: string }
  /** This week's check-in: your answer, kept only here, or skipped. */
  | { type: "checkIn"; week: string; answer: Mood | "skipped" };

export function nudgeReducer(s: NudgeState, a: NudgeAction): NudgeState {
  switch (a.type) {
    case "start":
      return s.log.startedAt === undefined ? { ...s, log: { ...s.log, startedAt: a.at } } : s;
    case "reached":
      return { ...s, log: { ...s.log, lastReachOut: a.at, reachCount: s.log.reachCount + 1 } };
    case "starter": {
      const text = a.text.trim();
      if (!text || text === a.base.trim()) return s;
      return { ...s, starters: { ...s.starters, [a.friendId]: { ...s.starters[a.friendId], [a.base]: text } } };
    }
    case "checkIn":
      return { ...s, log: { ...s.log, checkIns: { ...s.log.checkIns, [a.week]: a.answer } } };
    default:
      return { ...s, settings: settingsReducer(s.settings, a) };
  }
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** What was saved, or the defaults where it can't be read. */
export function readNudges(x: unknown): NudgeState {
  if (!x || typeof x !== "object") return emptyNudges;
  const { settings, log, starters } = x as { settings?: unknown; log?: Record<string, unknown>; starters?: unknown };
  const checkIns =
    log?.checkIns && typeof log.checkIns === "object"
      ? Object.fromEntries(Object.entries(log.checkIns as Record<string, unknown>).filter(([, v]) => v === "skipped" || isMood(v)) as [string, Mood | "skipped"][])
      : {};
  const startedAt = num(log?.startedAt);
  const lastReachOut = num(log?.lastReachOut);
  const migrated = migrateSettings(settings);
  return {
    settings: validSettings(migrated) ? migrated : defaultSettings,
    log: { ...(startedAt !== undefined ? { startedAt } : {}), ...(lastReachOut !== undefined ? { lastReachOut } : {}), reachCount: num(log?.reachCount) ?? 0, checkIns },
    starters: readStarters(starters),
  };
}

function readStarters(x: unknown): MyStarters {
  if (!x || typeof x !== "object") return {};
  return Object.fromEntries(
    Object.entries(x as Record<string, unknown>).flatMap(([friend, words]) => {
      if (!words || typeof words !== "object") return [];
      const kept = Object.entries(words as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string");
      return kept.length ? [[friend, Object.fromEntries(kept)]] : [];
    }),
  );
}

export type NudgeStore = { load(): Promise<NudgeState>; save(s: NudgeState): Promise<void> };
