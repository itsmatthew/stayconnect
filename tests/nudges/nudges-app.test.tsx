import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AppClient } from "@/app/intro/app-client";
import { demoData, type AppData } from "@/app/intro/app-data";
import { AppShown } from "@/app/intro/app-shown";
import { openArchiveStore } from "@/app/intro/archive/archive-store";
import { openPhotoStore } from "@/app/intro/daily5/photo-store";
import type { Share } from "@/app/intro/mail/mail";
import { chatStorageKey } from "@/app/intro/messages/use-chat";
import type { ChatState } from "@/app/intro/messages/conversations";
import { emptyNudges, type NudgeState, type NudgeStore } from "@/app/intro/nudges/state";

// Nudges & check-ins in the app (docs/specs/nudges.md).

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const DAY = 86_400_000;
const WEDNESDAY = at(2026, 11, 25, 12);
const SUNDAY_EVENING = at(2026, 11, 29, 18, 30);
let n = 0;
/** The demo, without its waiting gifts: they pop up first, and a nudge waits for them (NUDGE-8). */
const data: AppData = { ...demoData, gifts: () => [] };

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

/** Kept in memory, like localStorage across a reload. */
function memoryStore(start: NudgeState = emptyNudges): NudgeStore & { saved: NudgeState } {
  const s = {
    saved: start,
    load: async () => s.saved,
    save: async (next: NudgeState) => void (s.saved = next),
  };
  return s;
}

type Opts = { now?: number; tab?: "Circles" | "Me"; shown?: boolean; store?: NudgeStore; share?: Share; id?: number };
const renderApp = ({ now = WEDNESDAY, tab = "Circles", shown = true, store = memoryStore(), share = { share: async () => "shared" }, id = ++n }: Opts = {}) =>
  render(
    <AppShown.Provider value={shown}>
      <AppClient
        initialTab={tab}
        data={data}
        now={() => now}
        openStore={() => openPhotoStore(`nudge-photos-${id}`)}
        openArchive={() => openArchiveStore(`nudge-archive-${id}`)}
        hasFace={async () => true}
        decode={async (f) => f}
        nudgeStore={() => store}
        share={() => share}
      />
    </AppShown.Provider>,
  );

const settingsScreen = () => screen.getByRole("dialog", { name: "Nudges & check-ins" });
const openSettings = async () => {
  fireEvent.click(await screen.findByRole("button", { name: /^Nudges & check-ins/ }));
  return settingsScreen();
};

describe("settings (NUDGE-1 to NUDGE-7)", () => {
  it("opens from Me; pick people, switches and how often; kept after the app reopens", async () => {
    const store = memoryStore();
    const first = renderApp({ tab: "Me", store });
    const s = await openSettings();
    expect(within(s).getByText("Nobody picked yet. Two to four works best.")).toBeTruthy();
    fireEvent.click(within(s).getByRole("button", { name: "Leo" }));
    fireEvent.click(within(s).getByRole("button", { name: "Priya" }));
    expect(within(s).getByRole("button", { name: "Leo" }).getAttribute("aria-pressed")).toBe("true");
    expect(within(s).getByText("2 people picked. Two to four works best.")).toBeTruthy();
    expect(within(s).getByRole("radio", { name: "on" }).getAttribute("aria-checked")).toBe("true");
    expect(within(s).getByText("Every 10 to 15 days, at a random time: three people and an idea for reaching out. A nudge never means anything about anyone.")).toBeTruthy();
    fireEvent.click(within(s).getByRole("radio", { name: "off" }));
    expect(within(s).getByText("No nudges to reach out. Your Sunday check-in still comes.")).toBeTruthy();
    fireEvent.click(within(s).getByRole("switch", { name: "Quiet hours" }));
    expect(within(s).getByRole("switch", { name: "Quiet hours" }).getAttribute("aria-checked")).toBe("false");
    expect(within(s).getByRole("link", { name: "988" }).getAttribute("href")).toBe("tel:988");
    fireEvent.click(within(s).getByRole("button", { name: "Add someone not on the app" }));
    expect(within(s).getByText("Adding someone by their number comes later.")).toBeTruthy();
    fireEvent.click(within(s).getByRole("button", { name: "Back to Me" }));
    expect(screen.queryByRole("dialog", { name: "Nudges & check-ins" })).toBeNull();
    await waitFor(() => expect(store.saved.settings).toEqual({ people: ["leo", "priya"], sunday: true, reachOut: false, quiet: false }));

    first.unmount();
    renderApp({ tab: "Me", store });
    const again = await openSettings();
    await waitFor(() => expect(within(again).getByRole("button", { name: "Leo" }).getAttribute("aria-pressed")).toBe("true"));
  });
});

describe("the Sunday check-in (NUDGE-13 to NUDGE-16)", () => {
  it("comes on Sunday evening on Circles; Close skips the week and it doesn't come back", async () => {
    const store = memoryStore();
    const first = renderApp({ now: SUNDAY_EVENING, store });
    const card = await screen.findByRole("dialog", { name: "Sunday check-in" });
    expect(within(card).getByText("How have you really been this week?")).toBeTruthy();
    expect(within(card).getByText("Only you see your answer. Always.")).toBeTruthy();
    fireEvent.click(within(card).getByRole("button", { name: "Not this week" }));
    expect(screen.queryByRole("dialog", { name: "Sunday check-in" })).toBeNull();
    await waitFor(() => expect(store.saved.log.checkIns).toEqual({ "2026-W48": "skipped" }));
    first.unmount();
    renderApp({ now: SUNDAY_EVENING + 60_000, store });
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "Sunday check-in" })).toBeNull();
  });

  it("waits while the intro is still on, and never comes on a weekday", async () => {
    renderApp({ now: SUNDAY_EVENING, shown: false });
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "Sunday check-in" })).toBeNull();
    cleanup();
    renderApp({ now: at(2026, 11, 28, 19) });
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "Sunday check-in" })).toBeNull();
  });

  it("a good week: thanks, and the answer is kept only here", async () => {
    const store = memoryStore();
    renderApp({ now: SUNDAY_EVENING, store });
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Sunday check-in" })).getByRole("button", { name: "Good week" }));
    expect(screen.getByText("Thanks for checking in.")).toBeTruthy();
    await waitFor(() => expect(store.saved.log.checkIns["2026-W48"]).toBe("good"));
  });

  it("a rough week, told: your share sheet opens with the text and no link; it never says your people know", async () => {
    const sent: { url?: string; text: string }[] = [];
    const share: Share = { share: async (req) => (sent.push(req), "shared") };
    renderApp({ now: SUNDAY_EVENING, share, store: memoryStore({ ...emptyNudges, settings: { ...emptyNudges.settings, people: ["leo", "ana"] } }) });
    const card = await screen.findByRole("dialog", { name: "Sunday check-in" });
    fireEvent.click(within(card).getByRole("button", { name: "Rough week" }));
    expect(screen.getByText("Thanks for being honest.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "988" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Let my people know/ }));
    expect(screen.getByText("Send it to Leo and Ana")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Send it" }));
    await screen.findByText("Hope you have a better week. Remember, you are loved.");
    expect(sent).toEqual([{ text: "Having a rough week. Would mean a lot if you checked in on me." }]);
    expect(screen.queryByText(/Your people know/)).toBeNull();
  });

  it("a rough week with nobody picked asks you to pick first; Not right now says nobody will know", async () => {
    renderApp({ now: SUNDAY_EVENING });
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Sunday check-in" })).getByRole("button", { name: "Rough week" }));
    fireEvent.click(screen.getByRole("button", { name: /^Not right now/ }));
    expect(screen.getByText(/Nobody will know you answered/)).toBeTruthy();
    cleanup();

    renderApp({ now: SUNDAY_EVENING });
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Sunday check-in" })).getByRole("button", { name: "Rough week" }));
    fireEvent.click(screen.getByRole("button", { name: /Let my people know/ }));
    fireEvent.click(screen.getByRole("button", { name: "Pick your check-in people first" }));
    expect(settingsScreen()).toBeTruthy();
  });

  it("Check in now opens it any day from the settings", async () => {
    renderApp({ tab: "Me" });
    fireEvent.click(within(await openSettings()).getByRole("button", { name: "Check in now" }));
    expect(await screen.findByRole("dialog", { name: "Sunday check-in" })).toBeTruthy();
  });
});

describe("reach out (NUDGE-8 to NUDGE-12, NUDGE-18, NUDGE-19)", () => {
  // Nudges first loaded eleven days ago, so the first is due; the Sunday check-in is off so it can't come first.
  const due = WEDNESDAY;
  const reachStore = (log: Partial<NudgeState["log"]> = {}, rest: Partial<NudgeState> = {}) =>
    memoryStore({ ...emptyNudges, ...rest, settings: { ...emptyNudges.settings, sunday: false }, log: { ...emptyNudges.log, startedAt: due - 11 * DAY, ...log } });
  const sealed = () => (JSON.parse(localStorage.getItem(chatStorageKey(demoData.storageSuffix)) ?? "{}") as ChatState).sealed ?? [];
  const texts = () => Object.values((JSON.parse(localStorage.getItem(chatStorageKey(demoData.storageSuffix))!) as ChatState).conversations).flatMap((c) => c.messages).flatMap((m) => (m.kind === "text" ? [m.text] : []));
  /** The first row's action, and the friend's name from it. */
  const firstRow = async (action: string) => {
    const sheet = await screen.findByRole("dialog", { name: "Reach out today" });
    const button = within(within(sheet).getAllByRole("listitem")[0]).getByRole("button", { name: new RegExp(`^${action} with `) });
    return { sheet, button, name: button.getAttribute("aria-label")!.replace(`${action} with `, "") };
  };

  it("the first comes once its time has passed: three people, one theme; it shows once, counted", async () => {
    const store = reachStore();
    const first = renderApp({ now: due, store });
    const sheet = await screen.findByRole("dialog", { name: "Reach out today" });
    expect(within(sheet).getByText("Send one of them an old memory. They’ll like it more than you think.")).toBeTruthy();
    const rows = within(sheet).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    for (const r of rows) expect(within(r).getByRole("button", { name: /^Share an old memory with / })).toBeTruthy();
    await waitFor(() => expect(store.saved.log).toMatchObject({ lastReachOut: due, reachCount: 1 }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    first.unmount();
    renderApp({ now: due + 9 * DAY, store });
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "Reach out today" })).toBeNull();
  });

  it("nudges start counting the first time they load", async () => {
    const store = memoryStore();
    renderApp({ now: due, store });
    await waitFor(() => expect(store.saved.log.startedAt).toBe(due));
    expect(screen.queryByRole("dialog", { name: "Reach out today" })).toBeNull();
  });

  it("not before its time, not with it off, and not on another tab", async () => {
    renderApp({ now: due, store: reachStore({ startedAt: due - 4 * DAY }) });
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "Reach out today" })).toBeNull();
    cleanup();
    renderApp({ now: due, store: reachStore({ startedAt: due - 30 * DAY, lastReachOut: due - 9 * DAY, reachCount: 2 }) });
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "Reach out today" })).toBeNull();
    cleanup();
    const off = reachStore();
    off.saved = { ...off.saved, settings: { ...off.saved.settings, reachOut: false } };
    renderApp({ now: due, store: off });
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "Reach out today" })).toBeNull();
    cleanup();
    renderApp({ now: due, tab: "Me", store: reachStore() });
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "Reach out today" })).toBeNull();
  });

  it("share an old memory from your photos: it's sent sealed, then Sent, then the row says Sent", async () => {
    renderApp({ now: due, store: reachStore() });
    const { button, name } = await firstRow("Share an old memory");
    fireEvent.click(button);
    expect(screen.getByText("Share an old memory")).toBeTruthy();
    const send = screen.getByRole("button", { name: `Send to ${name}` }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Choose from your photos"), { target: { files: [new File(["x"], "us.jpg", { type: "image/jpeg", lastModified: at(2019, 6, 1) })] } });
    await waitFor(() => expect((screen.getByRole("button", { name: `Send to ${name}` }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "still think about this" }));
    expect((screen.getByLabelText("Your note") as HTMLTextAreaElement).value).toBe("still think about this");
    fireEvent.click(screen.getByRole("button", { name: `Send to ${name}` }));
    const sent = await screen.findByRole("dialog", { name: `Sent to ${name}` });
    expect(within(sent).getByText("Their ornament glows on your tree until they write back.")).toBeTruthy();
    expect(within(sent).getByText("1 of 3 today")).toBeTruthy();
    await waitFor(() => expect(sealed()).toHaveLength(1));
    expect(sealed()[0].note).toBe("still think about this");
    fireEvent.click(within(sent).getByRole("button", { name: "Done" }));
    const back = screen.getByRole("dialog", { name: "Reach out today" });
    expect(within(within(back).getAllByRole("listitem")[0]).getByText("Sent")).toBeTruthy();
  });

  it("the next theme is catch up: a starter replaces the note and is sent as a text", async () => {
    renderApp({ now: due, store: reachStore({ reachCount: 1 }) });
    const { sheet, button, name } = await firstRow("Catch up");
    expect(within(sheet).getByText("Ask one of them to catch up. A small plan goes a long way.")).toBeTruthy();
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: "free this weekend?" }));
    fireEvent.click(screen.getByRole("button", { name: "call later?" }));
    expect((screen.getByLabelText("Your note") as HTMLTextAreaElement).value).toBe("call later?");
    fireEvent.click(screen.getByRole("button", { name: `Send to ${name}` }));
    await screen.findByRole("dialog", { name: `Sent to ${name}` });
    expect(texts().filter((t) => t === "call later?")).toHaveLength(1);
  });

  it("an inside joke waits for your words", async () => {
    renderApp({ now: due, store: reachStore({ reachCount: 2 }) });
    const { button, name } = await firstRow("Drop an inside joke");
    fireEvent.click(button);
    expect((screen.getByRole("button", { name: `Send to ${name}` }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Your note"), { target: { value: "the goose. never forget." } });
    fireEvent.click(screen.getByRole("button", { name: `Send to ${name}` }));
    await screen.findByRole("dialog", { name: `Sent to ${name}` });
    expect(texts()).toContain("the goose. never forget.");
  });

  it("encouragement: change a starter's words for someone, and they get your words next time", async () => {
    const store = reachStore({ reachCount: 3 });
    const first = renderApp({ now: due, store });
    const { button, name } = await firstRow("Send encouragement");
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("button", { name: "enjoy your coffee this morning!" }));
    fireEvent.change(screen.getByLabelText("Your note"), { target: { value: "enjoy your iced tea this morning!" } });
    fireEvent.click(screen.getByRole("button", { name: `Send to ${name}` }));
    await screen.findByRole("dialog", { name: `Sent to ${name}` });
    expect(texts()).toContain("enjoy your iced tea this morning!");
    await waitFor(() => expect(Object.values(store.saved.starters)).toEqual([{ "enjoy your coffee this morning!": "enjoy your iced tea this morning!" }]));
    first.unmount();
    localStorage.removeItem(chatStorageKey(demoData.storageSuffix));

    // The same nudge again (same people): this friend's starter is now yours; the next friend's is the usual one.
    const again = reachStore({ reachCount: 3 }, { starters: store.saved.starters });
    renderApp({ now: due, store: again });
    const row = await firstRow("Send encouragement");
    expect(row.name).toBe(name);
    fireEvent.click(row.button);
    expect(screen.getByRole("button", { name: "enjoy your iced tea this morning!" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "enjoy your coffee this morning!" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    const other = within(screen.getByRole("dialog", { name: "Reach out today" })).getAllByRole("listitem")[1];
    fireEvent.click(within(other).getByRole("button", { name: /^Send encouragement with / }));
    expect(screen.getByRole("button", { name: "enjoy your coffee this morning!" })).toBeTruthy();
  });
});
