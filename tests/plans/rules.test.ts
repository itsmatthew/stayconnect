import { beforeEach, describe, expect, it } from "vitest";
import { duePlan, emptyPlans, MAX_PLANS, photoPlanFor, planReducer, readPlans, sentence, yearChoices, type Plan } from "@/app/intro/plans/plans";
import { localPlans } from "@/app/intro/plans/local-plans";

const photo: Plan = { id: "a", who: "group:madrid", when: { kind: "photo", year: 2021 }, action: "send" };
const sunday: Plan = { id: "b", who: "friend:sam", when: { kind: "weekly", day: 0 }, action: "message" };
const firstFri: Plan = { id: "c", who: "group:apt", when: { kind: "monthly", day: 5 }, action: "meet" };
const known = () => true;
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

describe("plan sentences (PLAN-4)", () => {
  it("reads as your own words", () => {
    expect(sentence(photo, "Madrid Crew")).toBe("When a photo from 2021 comes up, I’ll send it to Madrid Crew.");
    expect(sentence(sunday, "Grandma")).toBe("Every Sunday, I’ll message Grandma.");
    expect(sentence(firstFri, "Apt 4B")).toBe("On the first Friday of the month, I’ll suggest meeting up with Apt 4B.");
    expect(sentence({ ...sunday, action: "memory" }, "Sam")).toBe("Every Sunday, I’ll send Sam a memory.");
  });

  it("offers this year back 40 years (PLAN-3)", () => {
    const ys = yearChoices(new Date(2026, 10, 24));
    expect(ys[0]).toBe(2026);
    expect(ys.at(-1)).toBe(1986);
  });
});

describe("a photo plan comes up (PLAN-5)", () => {
  it("matches the photo's year, first plan wins, only for someone still around", () => {
    const other = { ...photo, id: "d", who: "friend:sam" };
    expect(photoPlanFor([photo, other], at(2021, 6, 1), known)?.id).toBe("a");
    expect(photoPlanFor([photo, other], at(2021, 6, 1), (w) => w !== "group:madrid")?.id).toBe("d");
    expect(photoPlanFor([photo], at(2022, 6, 1), known)).toBeUndefined();
    expect(photoPlanFor([sunday], at(2021, 6, 1), known)).toBeUndefined();
  });
});

describe("a day plan comes up (PLAN-6)", () => {
  const state = { plans: [photo, sunday, firstFri], shown: {} };
  it("on its weekday, from 9 am", () => {
    // Nov 29 2026 is a Sunday.
    expect(duePlan(state, at(2026, 11, 29, 8), known)).toBeUndefined();
    expect(duePlan(state, at(2026, 11, 29, 9), known)?.id).toBe("b");
    expect(duePlan(state, at(2026, 11, 30, 12), known)).toBeUndefined();
  });

  it("the first weekday of the month only", () => {
    // Dec 4 2026 is the first Friday; Dec 11 is the second.
    expect(duePlan(state, at(2026, 12, 4), known)?.id).toBe("c");
    expect(duePlan(state, at(2026, 12, 11), known)).toBeUndefined();
  });

  it("once a day, and again on its next day", () => {
    const shown = planReducer(state, { type: "shown", id: "b", at: at(2026, 11, 29, 10) });
    expect(duePlan(shown, at(2026, 11, 29, 20), known)).toBeUndefined();
    expect(duePlan(shown, at(2026, 12, 6, 10), known)?.id).toBe("b");
  });

  it("never for someone who's gone", () => {
    expect(duePlan(state, at(2026, 11, 29), () => false)).toBeUndefined();
  });
});

describe("keeping plans (PLAN-2, PLAN-7)", () => {
  it("adds up to 10, removes, and refuses a mismatched action", () => {
    let s = emptyPlans;
    for (let i = 0; i < MAX_PLANS + 2; i++) s = planReducer(s, { type: "add", plan: { ...sunday, id: `p${i}` } });
    expect(s.plans).toHaveLength(MAX_PLANS);
    s = planReducer(s, { type: "remove", id: "p0" });
    expect(s.plans).toHaveLength(MAX_PLANS - 1);
    expect(planReducer(emptyPlans, { type: "add", plan: { ...photo, action: "meet" } }).plans).toEqual([]);
  });

  it("reads only well-formed plans", () => {
    expect(readPlans({ plans: [photo, { id: 1 }, { ...sunday, when: { kind: "weekly", day: 9 } }], shown: { b: "2026-11-29", x: 3 } })).toEqual({ plans: [photo], shown: { b: "2026-11-29" } });
    expect(readPlans(null)).toEqual(emptyPlans);
  });

  beforeEach(() => localStorage.clear());
  it("survive a reload, per data set", async () => {
    await localPlans(".demo").save({ plans: [sunday], shown: {} });
    expect((await localPlans(".demo").load()).plans).toEqual([sunday]);
    expect(await localPlans("").load()).toEqual(emptyPlans);
  });
});
