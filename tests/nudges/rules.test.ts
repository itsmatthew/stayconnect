import { describe, expect, it } from "vitest";
import { conversationId, initialChatState, ME, type ChatMessage, type ChatState } from "@/app/intro/messages/conversations";
import {
  defaultSettings,
  orderPeople,
  pickNote,
  settingsReducer,
  validSettings,
  REACH_NOTES,
  type NudgeSettings,
} from "@/app/intro/nudges/settings";
import { checkInDue, dueReachOut, nextReachOut, quietNow, weekKey, type NudgeLog } from "@/app/intro/nudges/schedule";
import { reachOutPeople, reachWeight, sharedMemories } from "@/app/intro/nudges/reach-out";
import { emptyNudges, nudgeReducer, readNudges } from "@/app/intro/nudges/state";
import { STARTERS, THEMES, startersFor, themeAt } from "@/app/intro/nudges/themes";
import { MOODS, ROUGH_TEXT, checkInReducer } from "@/app/intro/nudges/check-in";

const DAY = 86_400_000;
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const emptyLog: NudgeLog = { reachCount: 0, checkIns: {} };

describe("settings (NUDGE-2 to NUDGE-5)", () => {
  it("starts with nobody picked, the Sunday check-in on, reach-out nudges on and quiet hours on", () => {
    expect(defaultSettings).toEqual({ people: [], sunday: true, reachOut: true, quiet: true });
  });

  it("toggles people, and you can unpick everyone", () => {
    let s = settingsReducer(defaultSettings, { type: "person", id: "a" });
    s = settingsReducer(s, { type: "person", id: "b" });
    expect(s.people).toEqual(["a", "b"]);
    s = settingsReducer(s, { type: "person", id: "a" });
    s = settingsReducer(s, { type: "person", id: "b" });
    expect(s.people).toEqual([]);
  });

  it("sets the switches", () => {
    let s = settingsReducer(defaultSettings, { type: "sunday", on: false });
    s = settingsReducer(s, { type: "reachOut", on: false });
    s = settingsReducer(s, { type: "quiet", on: false });
    expect(s).toEqual({ people: [], sunday: false, reachOut: false, quiet: false });
  });

  it("says how many are picked", () => {
    expect(pickNote(0)).toBe("Nobody picked yet. Two to four works best.");
    expect(pickNote(1)).toBe("1 person picked. Two to four works best.");
    expect(pickNote(3)).toBe("3 people picked. Two to four works best.");
  });

  it("explains off and on", () => {
    expect(REACH_NOTES.off).toBe("No nudges to reach out. Your Sunday check-in still comes.");
    expect(REACH_NOTES.on).toBe("Every 10 to 15 days, at a random time: three people and an idea for reaching out. A nudge never means anything about anyone.");
  });

  it("orders faces nest, branches, bloom, then everyone else", () => {
    const friends = [{ id: "e" }, { id: "b1" }, { id: "n" }, { id: "bl" }];
    expect(orderPeople(friends, { bl: "bloom", n: "nest", b1: "branches" }).map((f) => f.id)).toEqual(["n", "b1", "bl", "e"]);
  });

  it("checks what's saved", () => {
    expect(validSettings(defaultSettings)).toBe(true);
    expect(validSettings({ ...defaultSettings, reachOut: "yes" })).toBe(false);
    expect(validSettings({ ...defaultSettings, people: [1] })).toBe(false);
    expect(validSettings(null)).toBe(false);
  });

  it("reads settings saved before: 1 or 2 a week is on, off stays off (NUDGE-4)", () => {
    const old = (perWeek: number) => readNudges({ settings: { people: ["a"], sunday: false, perWeek, quiet: true }, log: { reachOut: ["2026-W48#0"], checkIns: {} } });
    expect(old(1).settings).toEqual({ people: ["a"], sunday: false, reachOut: true, quiet: true });
    expect(old(2).settings.reachOut).toBe(true);
    expect(old(0).settings.reachOut).toBe(false);
    expect(old(1).log).toEqual({ reachCount: 0, checkIns: {} });
  });
});

describe("when nudges come (NUDGE-5, NUDGE-8, NUDGE-13)", () => {
  const settings = (patch: Partial<NudgeSettings> = {}): NudgeSettings => ({ ...defaultSettings, ...patch });
  const monday = at(2026, 11, 23, 0, 0); // ISO week 48
  const dayOf = (t: number) => new Date(new Date(t).toDateString()).getTime();
  const daysBetween = (a: number, b: number) => Math.round((dayOf(b) - dayOf(a)) / DAY);

  it("names the ISO week", () => {
    expect(weekKey(monday)).toBe("2026-W48");
    expect(weekKey(at(2026, 11, 29, 23))).toBe("2026-W48");
    expect(weekKey(at(2026, 11, 30, 1))).toBe("2026-W49");
  });

  it("none until nudges have first loaded; the first comes 5 to 10 days after", () => {
    expect(nextReachOut(emptyLog, true)).toBeUndefined();
    for (let i = 0; i < 40; i++) {
      const started = monday + i * 7_919_000;
      const t = nextReachOut({ ...emptyLog, startedAt: started }, true)!;
      expect(daysBetween(started, t)).toBeGreaterThanOrEqual(5);
      expect(daysBetween(started, t)).toBeLessThanOrEqual(10);
    }
  });

  it("each after comes 10 to 15 days after the last, between 9 am and 11 pm, the same every time", () => {
    const days = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const last = monday + i * 13_337_000;
      const log = { ...emptyLog, startedAt: monday - 40 * DAY, lastReachOut: last, reachCount: 3 };
      const t = nextReachOut(log, true)!;
      expect(nextReachOut(log, true)).toBe(t);
      const d = daysBetween(last, t);
      days.add(d);
      expect(d).toBeGreaterThanOrEqual(10);
      expect(d).toBeLessThanOrEqual(15);
      expect(new Date(t).getHours()).toBeGreaterThanOrEqual(9);
      expect(new Date(t).getHours()).toBeLessThan(23);
    }
    expect(days.size).toBeGreaterThan(3);
  });

  it("knows quiet hours: 11 pm to 9 am, only while on", () => {
    expect(quietNow(at(2026, 11, 24, 23, 0), true)).toBe(true);
    expect(quietNow(at(2026, 11, 24, 8, 59), true)).toBe(true);
    expect(quietNow(at(2026, 11, 24, 9, 0), true)).toBe(false);
    expect(quietNow(at(2026, 11, 24, 23, 30), false)).toBe(false);
  });

  it("a reach-out nudge is due once its time has passed, while on, and not in quiet hours", () => {
    const log = { ...emptyLog, startedAt: monday, lastReachOut: monday + 9 * 3_600_000, reachCount: 1 };
    const t = nextReachOut(log, true)!;
    expect(dueReachOut(t - 60_000, settings(), log)).toBe(false);
    expect(dueReachOut(t + 60_000, settings(), log)).toBe(true);
    expect(dueReachOut(t + 60_000, settings({ reachOut: false }), log)).toBe(false);
    expect(dueReachOut(t + 30 * DAY, settings(), log)).toBe(true);
    const lateNight = new Date(t + DAY);
    lateNight.setHours(23, 30, 0, 0);
    expect(dueReachOut(lateNight.getTime(), settings(), log)).toBe(false);
    expect(dueReachOut(lateNight.getTime(), settings({ quiet: false }), log)).toBe(true);
  });

  it("the Sunday check-in is due Sunday from 6 pm, once a week, while on, and not in quiet hours", () => {
    const sunday = at(2026, 11, 29, 18, 0);
    expect(checkInDue(sunday - 60_000, settings(), emptyLog)).toBe(false);
    expect(checkInDue(sunday, settings(), emptyLog)).toBe(true);
    expect(checkInDue(at(2026, 11, 29, 23, 10), settings(), emptyLog)).toBe(false);
    expect(checkInDue(at(2026, 11, 29, 23, 10), settings({ quiet: false }), emptyLog)).toBe(true);
    expect(checkInDue(sunday, settings({ sunday: false }), emptyLog)).toBe(false);
    expect(checkInDue(sunday, settings(), { ...emptyLog, checkIns: { "2026-W48": "skipped" } })).toBe(false);
    expect(checkInDue(at(2026, 11, 28, 19), settings(), emptyLog)).toBe(false);
  });
});

describe("themes and starters (NUDGE-9, NUDGE-18, NUDGE-19)", () => {
  it("takes turns: memory, catch up, inside joke, encouragement, then round again", () => {
    expect([0, 1, 2, 3, 4, 5].map(themeAt)).toEqual(["memory", "catchUp", "joke", "encourage", "memory", "catchUp"]);
  });

  it("words each theme", () => {
    expect(THEMES.memory).toMatchObject({ action: "Share an old memory", kicker: "Share an old memory", line: "Send one of them an old memory. They’ll like it more than you think." });
    expect(THEMES.catchUp).toMatchObject({ action: "Catch up", line: "Ask one of them to catch up. A small plan goes a long way." });
    expect(THEMES.joke).toMatchObject({ action: "Drop an inside joke", line: "Bring back an old inside joke. Only you two will get it." });
    expect(THEMES.encourage).toMatchObject({ action: "Send encouragement", line: "A few kind words can make someone’s day." });
    expect(THEMES.memory.photos).toBe(true);
    expect(THEMES.encourage.photos).toBe(false);
  });

  it("has a few starters for each theme", () => {
    expect(STARTERS.catchUp).toEqual(["want to grab food this week?", "call later?", "free this weekend?", "coffee soon?", "how have you really been?"]);
    expect(STARTERS.encourage).toEqual(["enjoy your coffee this morning!", "did you catch the game last night?!", "go listen to this song: ", "hope today goes easy on you", "proud of you"]);
    expect(STARTERS.memory.length).toBeGreaterThanOrEqual(3);
    expect(STARTERS.joke.length).toBeGreaterThanOrEqual(3);
  });

  it("your own words replace a starter for that friend only", () => {
    const mine = { dad: { "enjoy your coffee this morning!": "enjoy your iced tea this morning!" } };
    const dad = startersFor("encourage", "dad", mine);
    expect(dad[0]).toEqual({ base: "enjoy your coffee this morning!", text: "enjoy your iced tea this morning!" });
    expect(dad[1]).toEqual({ base: "did you catch the game last night?!", text: "did you catch the game last night?!" });
    expect(startersFor("encourage", "sam", mine)[0].text).toBe("enjoy your coffee this morning!");
  });

  it("keeps your words only when you changed a starter", () => {
    let s = nudgeReducer(emptyNudges, { type: "starter", friendId: "dad", base: "enjoy your coffee this morning!", text: "enjoy your iced tea this morning!" });
    expect(s.starters).toEqual({ dad: { "enjoy your coffee this morning!": "enjoy your iced tea this morning!" } });
    s = nudgeReducer(s, { type: "starter", friendId: "dad", base: "proud of you", text: "proud of you" });
    expect(s.starters.dad["proud of you"]).toBeUndefined();
    s = nudgeReducer(s, { type: "starter", friendId: "dad", base: "proud of you", text: "   " });
    expect(s.starters.dad["proud of you"]).toBeUndefined();
    expect(readNudges(JSON.parse(JSON.stringify(s))).starters).toEqual(s.starters);
  });

  it("counts each reach-out shown, and remembers when", () => {
    let s = nudgeReducer(emptyNudges, { type: "start", at: 5 });
    s = nudgeReducer(s, { type: "start", at: 9 });
    expect(s.log.startedAt).toBe(5);
    s = nudgeReducer(s, { type: "reached", at: 100 });
    s = nudgeReducer(s, { type: "reached", at: 200 });
    expect(s.log).toMatchObject({ startedAt: 5, lastReachOut: 200, reachCount: 2 });
    expect(readNudges(JSON.parse(JSON.stringify(s))).log).toEqual(s.log);
  });
});

describe("who comes up (NUDGE-9)", () => {
  const NOW = at(2026, 11, 24, 12);
  const friends = [{ id: "connor" }, { id: "ella" }, { id: "jacky" }, { id: "maya" }, { id: "dev" }];
  const msg = (from: string, t: number, kind: "text" | "memory" = "text", i = 0): ChatMessage =>
    kind === "text" ? { id: `${from}-${t}-${i}`, kind, from, at: t, text: "hi" } : { id: `${from}-${t}-${i}`, kind, from, at: t, photoId: `p-${t}`, takenAt: t - 400 * DAY, note: "" };
  const chatWith = (rows: Record<string, ChatMessage[]>): ChatState =>
    initialChatState(Object.entries(rows).map(([id, messages]) => ({ id: conversationId("friend", id), messages, lastOpenedAt: 0 })));

  it("weighs time since you talked a little: 1, up to 2 at 60 days, and never talked is 2", () => {
    expect(reachWeight(undefined)).toBe(2);
    expect(reachWeight(0)).toBe(1);
    expect(reachWeight(30)).toBe(1.5);
    expect(reachWeight(60)).toBe(2);
    expect(reachWeight(400)).toBe(2);
  });

  it("three different people, the same for the same nudge, nobody from the last 7 days", () => {
    const chat = chatWith({ jacky: [msg(ME, NOW - 3 * DAY)], connor: [msg(ME, NOW - 21 * DAY)] });
    const picked = reachOutPeople(friends, chat, NOW, "seed-a");
    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);
    expect(picked).not.toContain("jacky");
    expect(reachOutPeople(friends, chat, NOW, "seed-a")).toEqual(picked);
  });

  it("is mostly chance: over many nudges everyone comes up, and longer-ago comes up a bit more", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `f${i}` }));
    const chat = chatWith(Object.fromEntries(many.map((f, i) => [f.id, [msg(f.id, NOW - (i < 6 ? 8 : 90) * DAY)]])));
    const counts: Record<string, number> = {};
    for (let i = 0; i < 600; i++) for (const id of reachOutPeople(many, chat, NOW, `n${i}`)) counts[id] = (counts[id] ?? 0) + 1;
    const recent = many.slice(0, 6).reduce((a, f) => a + (counts[f.id] ?? 0), 0);
    const longAgo = many.slice(6).reduce((a, f) => a + (counts[f.id] ?? 0), 0);
    for (const f of many) expect(counts[f.id] ?? 0).toBeGreaterThan(40);
    expect(longAgo).toBeGreaterThan(recent);
    expect(longAgo).toBeLessThan(recent * 2.2);
  });

  it("sealed memories you sent count as talking", () => {
    const chat = { ...chatWith({}), sealed: [{ id: "s", conversationId: conversationId("friend", "connor"), photoId: "p", takenAt: 0, note: "", sentAt: NOW - 2 * DAY }] };
    expect(reachOutPeople([{ id: "connor" }], chat, NOW, "x")).toEqual([]);
  });

  it("finds memories you two share, from your chat and circles you're both in, oldest first", () => {
    const chat = chatWith({ connor: [msg("connor", NOW - 10 * DAY, "memory", 1)] });
    chat.conversations["group:robin"] = { id: "group:robin", lastOpenedAt: 0, messages: [msg("maya", NOW - 5 * DAY, "memory", 2), msg("connor", NOW - 50 * DAY, "memory", 3)] };
    chat.conversations["group:other"] = { id: "group:other", lastOpenedAt: 0, messages: [msg("maya", NOW - DAY, "memory", 4)] };
    const groups = [
      { id: "robin", name: "Red Robin", members: ["connor", "maya"] },
      { id: "other", name: "Other", members: ["maya"] },
    ];
    const shared = sharedMemories("connor", chat, groups);
    expect(shared.map((m) => m.from)).toEqual(["From Red Robin", "From your chat", "From Red Robin"]);
    expect(shared[0].takenAt).toBeLessThanOrEqual(shared[1].takenAt);
    expect(sharedMemories("nobody", chat, groups)).toEqual([]);
  });
});

describe("the check-in (NUDGE-13 to NUDGE-16)", () => {
  it("has five answers", () => {
    expect(MOODS.map((m) => m.label)).toEqual(["Rough", "Meh", "Okay", "Good", "Great"]);
  });

  it("a rough week asks what you'd like; the rest say thanks", () => {
    expect(checkInReducer({ step: "ask" }, { type: "answer", mood: "rough" })).toEqual({ step: "rough", mood: "rough" });
    expect(checkInReducer({ step: "ask" }, { type: "answer", mood: "good" })).toEqual({ step: "thanks", mood: "good" });
  });

  it("from a rough week: tell your people, or not right now", () => {
    const rough = { step: "rough", mood: "rough" } as const;
    expect(checkInReducer(rough, { type: "tell" })).toEqual({ step: "tell", mood: "rough" });
    expect(checkInReducer({ step: "tell", mood: "rough" }, { type: "shared" })).toEqual({ step: "shared", mood: "rough" });
    expect(checkInReducer(rough, { type: "notNow" })).toEqual({ step: "notNow", mood: "rough" });
  });

  it("has the text to send", () => {
    expect(ROUGH_TEXT).toBe("Having a rough week. Would mean a lot if you checked in on me.");
  });
});
