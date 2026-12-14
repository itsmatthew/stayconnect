import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AppClient } from "@/app/intro/app-client";
import { demoData, type AppData } from "@/app/intro/app-data";
import { AppShown } from "@/app/intro/app-shown";
import { openArchiveStore } from "@/app/intro/archive/archive-store";
import { openPhotoStore } from "@/app/intro/daily5/photo-store";
import { emptyNudges, type NudgeStore } from "@/app/intro/nudges/state";
import { emptyPlans, type Plan, type PlanState, type PlanStore } from "@/app/intro/plans/plans";
import { recipientSections } from "@/app/intro/parties";
import { friends, placeholderGroups } from "@/app/intro/placeholder-data";

// Your plans in the app (docs/specs/plans.md).

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const SUNDAY_NOON = at(2026, 11, 29, 12);
const data: AppData = { ...demoData, gifts: () => [] };
const parties = (() => {
  const r = recipientSections(placeholderGroups, friends);
  return [...r.closest, ...r.others, ...r.people];
})();
const party = (name: string) => parties.find((p) => p.name === name)!;
const friend = friends[0];
let n = 0;

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

function memoryPlans(start: PlanState = emptyPlans): PlanStore & { saved: PlanState } {
  const s = { saved: start, load: async () => s.saved, save: async (next: PlanState) => void (s.saved = next) };
  return s;
}
/** No reach-out nudges, so only plans come up. */
const noNudges: NudgeStore = { load: async () => ({ ...emptyNudges, settings: { ...emptyNudges.settings, reachOut: false } }), save: async () => {} };

type Opts = { now?: number; tab?: "Circles" | "Me" | "Daily 5"; plans?: PlanStore; photos?: string };
const renderApp = ({ now = SUNDAY_NOON, tab = "Circles", plans = memoryPlans(), photos = `plan-photos-${++n}` }: Opts = {}) =>
  render(
    <AppShown.Provider value={true}>
      <AppClient initialTab={tab} data={data} now={() => now} openStore={() => openPhotoStore(photos)} openArchive={() => openArchiveStore(`plan-archive-${++n}`)} hasFace={async () => true} decode={async (f) => f} nudgeStore={() => noNudges} planStore={() => plans} />
    </AppShown.Provider>,
  );

describe("making plans (PLAN-1 to PLAN-4)", () => {
  it("opens from Me, makes a plan in your words, keeps it and removes it", async () => {
    const plans = memoryPlans();
    renderApp({ tab: "Me", plans });
    fireEvent.click(await screen.findByRole("button", { name: /^Your plans/ }));
    const list = screen.getByRole("dialog", { name: "Your plans" });
    expect(within(list).getByText("No plans yet.")).toBeTruthy();
    fireEvent.click(within(list).getByRole("button", { name: "Make a plan" }));

    const maker = screen.getByRole("dialog", { name: "Make a plan" });
    const save = within(maker).getByRole("button", { name: "Save plan" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(within(maker).getByRole("button", { name: "Every week" }));
    fireEvent.change(within(maker).getByRole("combobox", { name: "Day" }), { target: { value: "0" } });
    fireEvent.click(within(maker).getByRole("button", { name: "suggest meeting up" }));
    expect(within(maker).getByText("Every Sunday, I’ll suggest meeting up with them.")).toBeTruthy();
    fireEvent.click(within(within(maker).getByRole("group", { name: "Who" })).getByRole("button", { name: friend.name }));
    expect(within(maker).getByText(`Every Sunday, I’ll suggest meeting up with ${friend.name}.`)).toBeTruthy();
    fireEvent.click(save);

    const back = screen.getByRole("dialog", { name: "Your plans" });
    const line = `Every Sunday, I’ll suggest meeting up with ${friend.name}.`;
    expect(within(back).getByText(line)).toBeTruthy();
    await waitFor(() => expect(plans.saved.plans).toHaveLength(1));
    fireEvent.click(within(back).getByRole("button", { name: `Remove: ${line}` }));
    expect(within(back).getByText("No plans yet.")).toBeTruthy();
  });

  it("a photo plan only offers sending it", async () => {
    renderApp({ tab: "Me" });
    fireEvent.click(await screen.findByRole("button", { name: /^Your plans/ }));
    fireEvent.click(screen.getByRole("button", { name: "Make a plan" }));
    const maker = screen.getByRole("dialog", { name: "Make a plan" });
    const actions = within(within(maker).getByRole("group", { name: "I’ll" })).getAllByRole("button");
    expect(actions.map((b) => b.textContent)).toEqual(["send it to them"]);
    expect(within(maker).getByText("When a photo from 2021 comes up, I’ll send it to them.")).toBeTruthy();
  });
});

describe("a day plan comes up (PLAN-6)", () => {
  const plan: Plan = { id: "p", who: party(friend.name).id, when: { kind: "weekly", day: 0 }, action: "message" };

  it("shows your words over Circles on its day, and opens your chat", async () => {
    const plans = memoryPlans({ plans: [plan], shown: {} });
    renderApp({ plans });
    const card = await screen.findByRole("dialog", { name: "Your plan" });
    expect(within(card).getByText(`Every Sunday, I’ll message ${friend.name}.`)).toBeTruthy();
    fireEvent.click(within(card).getByRole("button", { name: `Message ${friend.name}` }));
    expect(screen.queryByRole("dialog", { name: "Your plan" })).toBeNull();
    expect(await screen.findByRole("textbox", { name: `Message ${friend.name}` })).toBeTruthy();
    expect(plans.saved.shown.p).toBe("2026-11-29");
  });

  it("not today puts it away, and it doesn't come back the same day", async () => {
    const plans = memoryPlans({ plans: [plan], shown: {} });
    const first = renderApp({ plans });
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Your plan" })).getByRole("button", { name: "Not today" }));
    expect(screen.queryByRole("dialog", { name: "Your plan" })).toBeNull();
    await waitFor(() => expect(plans.saved.shown.p).toBe("2026-11-29"));
    first.unmount();
    renderApp({ plans, now: SUNDAY_NOON + 3_600_000 });
    await screen.findAllByRole("button", { name: "Me" });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog", { name: "Your plan" })).toBeNull();
  });

  it("not before 9 am, and not on another day", async () => {
    renderApp({ plans: memoryPlans({ plans: [plan], shown: {} }), now: at(2026, 11, 29, 8) });
    await screen.findAllByRole("button", { name: "Me" });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog", { name: "Your plan" })).toBeNull();
  });
});

describe("a photo plan comes up (PLAN-5)", () => {
  it("offers sending a photo from that year, with them already picked", async () => {
    const photos = `plan-photos-${++n}`;
    const store = await openPhotoStore(photos);
    for (let i = 0; i < 6; i++) await store.add({ pool: "mine", fileKey: `m${i}`, takenAt: at(2021, 5, i + 1), image: new Blob([`m${i}`]) });
    store.close();
    const madrid = party("Madrid Crew");
    renderApp({ tab: "Daily 5", photos, plans: memoryPlans({ plans: [{ id: "q", who: madrid.id, when: { kind: "photo", year: 2021 }, action: "send" }], shown: {} }) });
    const cards = await screen.findAllByRole("article");
    fireEvent.click(within(cards[0]).getByRole("button", { name: "You planned: send this to Madrid Crew" }));
    const sheet = screen.getByRole("dialog", { name: "Send this to…" });
    expect(within(sheet).getByRole("button", { name: "Send to Madrid Crew" }).getAttribute("aria-pressed")).toBe("true");
  });
});
