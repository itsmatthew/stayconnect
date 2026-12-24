// When nudges come (docs/specs/nudges.md, NUDGE-5, NUDGE-8, NUDGE-13). Plain TypeScript: times are local.

import { isoWeek } from "../archive/periods";
import { seededRandom } from "../seeded";
import type { Mood } from "./check-in";
import type { NudgeSettings } from "./settings";

const QUIET_FROM = 23;
const QUIET_UNTIL = 9;
const CHECK_IN_HOUR = 18;
/** Days to the first reach-out nudge, and between the ones after (NUDGE-8). */
const FIRST_DAYS = [5, 10] as const;
const EVERY_DAYS = [10, 15] as const;

/**
 * `startedAt`: when nudges first loaded in this browser. `lastReachOut`: when the last reach-out nudge showed;
 * `reachCount`: how many have, which picks the next theme. `checkIns`: week key → your answer, or skipped.
 */
export type NudgeLog = { startedAt?: number; lastReachOut?: number; reachCount: number; checkIns: Record<string, Mood | "skipped"> };
export const emptyLog: NudgeLog = { reachCount: 0, checkIns: {} };

/** "2026-W48". */
export function weekKey(t: number): string {
  const { year, week } = isoWeek(t);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

export function quietNow(t: number, quiet: boolean): boolean {
  if (!quiet) return false;
  const h = new Date(t).getHours();
  return h >= QUIET_FROM || h < QUIET_UNTIL;
}

/** What the next reach-out nudge is counted from, and so its seed: the last one shown, else when nudges first loaded. */
export function reachBase(log: NudgeLog): number | undefined {
  return log.lastReachOut ?? log.startedAt;
}

/**
 * When the next reach-out nudge comes: 5 to 10 days after nudges first loaded, then 10 to 15 days after the last one
 * showed, at a random minute between 9 am and 11 pm (any minute with quiet hours off). Seeded by what it's counted from,
 * so a reload never moves it. Undefined until nudges have loaded once.
 */
export function nextReachOut(log: NudgeLog, quiet: boolean): number | undefined {
  const base = reachBase(log);
  if (base === undefined) return undefined;
  const rand = seededRandom(`reach:${base}`);
  const [low, high] = log.lastReachOut === undefined ? FIRST_DAYS : EVERY_DAYS;
  const days = low + Math.floor(rand() * (high - low + 1));
  const [from, until] = quiet ? [QUIET_UNTIL * 60, QUIET_FROM * 60] : [0, 24 * 60];
  const minute = from + Math.floor(rand() * (until - from));
  const b = new Date(base);
  return new Date(b.getFullYear(), b.getMonth(), b.getDate() + days).getTime() + minute * 60_000;
}

/** A reach-out nudge is due once its time has passed, while they're on and it isn't quiet hours. Missed ones don't pile up. */
export function dueReachOut(now: number, settings: NudgeSettings, log: NudgeLog): boolean {
  if (!settings.reachOut || quietNow(now, settings.quiet)) return false;
  const next = nextReachOut(log, settings.quiet);
  return next !== undefined && next <= now;
}

/** Sundays from 6 pm, once a week, while the switch is on and it isn't quiet hours. */
export function checkInDue(now: number, settings: NudgeSettings, log: NudgeLog): boolean {
  const d = new Date(now);
  if (!settings.sunday || d.getDay() !== 0 || d.getHours() < CHECK_IN_HOUR || quietNow(now, settings.quiet)) return false;
  return !(weekKey(now) in log.checkIns);
}
