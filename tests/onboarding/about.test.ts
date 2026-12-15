import { describe, expect, it } from "vitest";
import { aboutReducer, daysInMonth, emptyAbout, placesLine, readAbout, shouldAsk, NAME_MAX, PLACE_MAX, PLACES_MAX, type About } from "@/app/intro/onboarding/about";

// A few questions first (docs/specs/onboarding.md, ONB-23 to ONB-27).

const run = (...actions: Parameters<typeof aboutReducer>[1][]) => actions.reduce(aboutReducer, emptyAbout);

describe("your answers (ONB-24 to ONB-26)", () => {
  it("starts empty and not done", () => {
    expect(emptyAbout).toEqual({ name: "", places: [], done: false });
  });

  it("tidies your name and keeps it short", () => {
    expect(run({ type: "name", text: "  Jackson   B " }).name).toBe("Jackson B");
    expect(run({ type: "name", text: "x".repeat(40) }).name).toHaveLength(NAME_MAX);
  });

  it("keeps a birthday as month and day only, and can clear it", () => {
    expect(run({ type: "birthday", month: 3, day: 7 }).birthday).toBe("03-07");
    expect(run({ type: "birthday", month: 2, day: 29 }).birthday).toBe("02-29");
    expect(run({ type: "birthday", month: 3, day: 7 }, { type: "birthday" }).birthday).toBeUndefined();
  });

  it("knows how many days each month can have, 29 for February", () => {
    expect([1, 2, 4, 12].map(daysInMonth)).toEqual([31, 29, 30, 31]);
  });

  it("adds places: tidied, never twice, at most 6; and removes them", () => {
    let a = run({ type: "addPlace", text: " Gainesville " }, { type: "addPlace", text: "gainesville" }, { type: "addPlace", text: "   " }, { type: "addPlace", text: "Atlanta" });
    expect(a.places).toEqual(["Gainesville", "Atlanta"]);
    expect(run({ type: "addPlace", text: "y".repeat(60) }).places[0]).toHaveLength(PLACE_MAX);
    for (let i = 0; i < 10; i++) a = aboutReducer(a, { type: "addPlace", text: `Town ${i}` });
    expect(a.places).toHaveLength(PLACES_MAX);
    a = aboutReducer(a, { type: "removePlace", place: "Atlanta" });
    expect(a.places).not.toContain("Atlanta");
  });

  it("says where you grew up in a sentence", () => {
    expect(placesLine([])).toBe("");
    expect(placesLine(["Gainesville"])).toBe("Gainesville");
    expect(placesLine(["Gainesville", "Atlanta"])).toBe("Gainesville and Atlanta");
    expect(placesLine(["Gainesville", "Atlanta", "Madrid"])).toBe("Gainesville, Atlanta and Madrid");
  });

  it("is done once, and reads back what was saved", () => {
    const a = run({ type: "name", text: "Jackson" }, { type: "birthday", month: 9, day: 1 }, { type: "addPlace", text: "Gainesville" }, { type: "done" });
    expect(a.done).toBe(true);
    expect(readAbout(JSON.parse(JSON.stringify(a)))).toEqual(a);
    expect(readAbout(null)).toEqual(emptyAbout);
    expect(readAbout({ name: 5, birthday: "13-40", places: ["ok", 3], done: "yes" })).toEqual({ name: "", places: ["ok"], done: false });
  });
});

describe("who is asked (ONB-23)", () => {
  const ask = (patch: Partial<{ loaded: boolean; about: About; hasCircles: boolean; invited: boolean }>) =>
    shouldAsk({ loaded: true, about: emptyAbout, hasCircles: false, invited: false, ...patch });

  it("someone new with no circles, or who opened an invite link", () => {
    expect(ask({})).toBe(true);
    expect(ask({ hasCircles: true, invited: true })).toBe(true);
  });

  it("never someone with circles already, before what's saved is read, or once answered", () => {
    expect(ask({ hasCircles: true })).toBe(false);
    expect(ask({ loaded: false })).toBe(false);
    expect(ask({ about: { ...emptyAbout, done: true } })).toBe(false);
  });
});
