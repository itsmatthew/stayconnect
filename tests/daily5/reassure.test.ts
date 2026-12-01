import { beforeEach, describe, expect, it } from "vitest";
import { emptyHistory, FIRST_SENDS, historyReducer, localSendHistory, readHistory, REASSURANCES, reassurance, STUDY_LINE } from "@/app/intro/daily5/reassure";

const days = Array.from({ length: 300 }, (_, i) => `2026-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}-${i}`);

describe("the reassurance line (D5-15)", () => {
  it("always shows on the first sends", () => {
    for (let sends = 0; sends < FIRST_SENDS; sends++) for (const d of days) expect(REASSURANCES).toContain(reassurance({ sends, hesitated: false }, d));
  });

  it("after closing without sending, the next sheet shows the studies line", () => {
    expect(reassurance({ sends: 20, hesitated: true }, "2026-11-24")).toBe(STUDY_LINE);
    expect(reassurance({ sends: 0, hesitated: true }, "2026-11-24")).toBe(STUDY_LINE);
  });

  it("after that, about one send in three", () => {
    const shown = days.filter((d) => reassurance({ sends: 10, hesitated: false }, d) !== null).length;
    expect(shown / days.length).toBeGreaterThan(0.22);
    expect(shown / days.length).toBeLessThan(0.45);
  });

  it("is the same every time for the same day and count, so reopening never changes it", () => {
    for (const d of days.slice(0, 30)) expect(reassurance({ sends: 7, hesitated: false }, d)).toBe(reassurance({ sends: 7, hesitated: false }, d));
  });

  it("uses every line", () => {
    const seen = new Set(days.map((d) => reassurance({ sends: 0, hesitated: false }, d)));
    expect([...seen].sort()).toEqual([...REASSURANCES].sort());
  });

  it("a send counts and clears hesitating; closing marks it", () => {
    const cancelled = historyReducer(emptyHistory, "cancelled");
    expect(cancelled).toEqual({ sends: 0, hesitated: true });
    expect(historyReducer(cancelled, "sent")).toEqual({ sends: 1, hesitated: false });
  });

  it("reads only well-formed saved history", () => {
    expect(readHistory({ sends: 4, hesitated: true })).toEqual({ sends: 4, hesitated: true });
    expect(readHistory({ sends: -2, hesitated: "yes" })).toEqual(emptyHistory);
    expect(readHistory(null)).toEqual(emptyHistory);
  });

  describe("kept in this browser", () => {
    beforeEach(() => localStorage.clear());
    it("survives a reload, per data set", () => {
      localSendHistory(".demo").save({ sends: 5, hesitated: false });
      expect(localSendHistory(".demo").load()).toEqual({ sends: 5, hesitated: false });
      expect(localSendHistory("").load()).toEqual(emptyHistory);
    });
  });
});
