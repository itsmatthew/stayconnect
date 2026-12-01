// The reassurance line on the send sheet (docs/specs/daily5.md, D5-15; docs/principles.md, rule 4).
// People underestimate how much a surprise message means to the person who gets it; this tells them what's true.
import { seededRandom } from "../seeded";

export const REASSURANCES = [
  "They’ll like getting this more than you think.",
  "A photo out of nowhere means more to them than it feels like to you.",
  "They’ll be glad you thought of them.",
  "In studies, people who got a message out of the blue liked it far more than the sender guessed.",
] as const;
/** The research line, for someone who just hesitated. */
export const STUDY_LINE = REASSURANCES[3];
/** Always shown on your first sends, while sending still feels awkward. */
export const FIRST_SENDS = 3;
/** After that, about one send in three. */
export const LATER_CHANCE = 1 / 3;

/** What we keep: how many photos you've sent, and whether you closed the sheet last time without sending. */
export type SendHistory = { sends: number; hesitated: boolean };
export const emptyHistory: SendHistory = { sends: 0, hesitated: false };

export function readHistory(raw: unknown): SendHistory {
  const r = raw as Partial<SendHistory> | null;
  return {
    sends: typeof r?.sends === "number" && r.sends >= 0 ? Math.floor(r.sends) : 0,
    hesitated: r?.hesitated === true,
  };
}

/**
 * The line for the sheet, or none. Seeded by the day and the send count, so opening and closing the sheet never
 * changes it; it never depends on the photo, so its absence says nothing about the photo.
 */
export function reassurance(h: SendHistory, day: string): string | null {
  if (h.hesitated) return STUDY_LINE;
  const rand = seededRandom(`${day}:${h.sends}`);
  if (h.sends >= FIRST_SENDS && rand() >= LATER_CHANCE) return null;
  return REASSURANCES[Math.floor(rand() * REASSURANCES.length)];
}

export const historyReducer = (h: SendHistory, a: "sent" | "cancelled"): SendHistory =>
  a === "sent" ? { sends: h.sends + 1, hesitated: false } : { ...h, hesitated: true };

export type SendHistoryStore = { load: () => SendHistory; save: (h: SendHistory) => void };

export const sendHistoryKey = (suffix: string) => `nowandthen.sends.v1${suffix}`;

/** TODO(server): kept in this browser. It only ever counts; nothing about who or what was sent. */
export function localSendHistory(suffix: string): SendHistoryStore {
  const key = sendHistoryKey(suffix);
  return {
    load: () => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? readHistory(JSON.parse(raw)) : emptyHistory;
      } catch {
        return emptyHistory;
      }
    },
    save: (h) => {
      try {
        localStorage.setItem(key, JSON.stringify(h));
      } catch {
        // Blocked: it still holds until the app closes.
      }
    },
  };
}
