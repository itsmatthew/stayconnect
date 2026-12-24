import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AppClient } from "@/app/intro/app-client";
import { demoData, emptyData, type AppData } from "@/app/intro/app-data";
import { AppShown } from "@/app/intro/app-shown";
import { openArchiveStore } from "@/app/intro/archive/archive-store";
import { openPhotoStore } from "@/app/intro/daily5/photo-store";
import { aboutKey } from "@/app/intro/onboarding/local-about";
import { encodeInvite } from "@/app/intro/onboarding/invite";
import { openOrnamentStore } from "@/app/intro/ornaments/ornament-store";
import { emptyNudges, type NudgeState, type NudgeStore } from "@/app/intro/nudges/state";

// A few questions first (docs/specs/onboarding.md, ONB-23 to ONB-28).

const NOW = new Date(2026, 10, 8, 9).getTime();
let n = 0;
beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

function memoryNudges(): NudgeStore & { saved: NudgeState } {
  const s = { saved: emptyNudges, load: async () => s.saved, save: async (next: NudgeState) => void (s.saved = next) };
  return s;
}

type Opts = { data?: AppData; shown?: boolean; nudges?: NudgeStore; invite?: string | null; tab?: "Circles" | "Me" };
const app = ({ data = emptyData, shown = true, nudges = memoryNudges(), invite = null, tab = "Circles" }: Opts = {}) => {
  const id = ++n;
  return (
    <AppShown.Provider value={shown}>
      <AppClient
        initialTab={tab}
        data={data}
        now={() => NOW}
        openStore={() => openPhotoStore(`about-photos-${id}`)}
        openArchive={() => openArchiveStore(`about-archive-${id}`)}
        openOrnaments={() => openOrnamentStore(`about-orn-${id}`)}
        hasFace={async () => true}
        nudgeStore={() => nudges}
        inviteLink={{ read: () => invite, clear: () => {} }}
        tourDelayMs={0}
      />
    </AppShown.Provider>
  );
};
const questions = () => screen.findByRole("dialog", { name: "A few questions" });
const saved = () => JSON.parse(localStorage.getItem(aboutKey("")) ?? "null");
const next = (d: HTMLElement) => within(d).getByRole("button", { name: "Next" }) as HTMLButtonElement;

/** Answers all four, turning nudges on. */
async function answerAll() {
  const d = await questions();
  fireEvent.change(within(d).getByLabelText("Your name"), { target: { value: "Jackson" } });
  fireEvent.click(next(d));
  fireEvent.change(within(d).getByLabelText("Month"), { target: { value: "3" } });
  fireEvent.change(within(d).getByLabelText("Day"), { target: { value: "7" } });
  fireEvent.click(next(d));
  fireEvent.change(within(d).getByLabelText("A place you grew up"), { target: { value: "Gainesville" } });
  fireEvent.click(within(d).getByRole("button", { name: "Add" }));
  fireEvent.change(within(d).getByLabelText("A place you grew up"), { target: { value: "Atlanta" } });
  fireEvent.keyDown(within(d).getByLabelText("A place you grew up"), { key: "Enter" });
  fireEvent.click(next(d));
  fireEvent.click(within(d).getByRole("button", { name: "Turn on nudges" }));
}

describe("the questions (ONB-23 to ONB-27)", () => {
  it("one at a time: your name, birthday, places, then nudges; saved once and gone", async () => {
    const nudges = memoryNudges();
    render(app({ nudges }));
    const d = await questions();
    expect(within(d).getByText("1 of 4")).toBeTruthy();
    expect(within(d).getByText("What do your friends call you?")).toBeTruthy();
    expect(next(d).disabled).toBe(true);
    fireEvent.change(within(d).getByLabelText("Your name"), { target: { value: "  Jackson " } });
    fireEvent.click(next(d));

    expect(within(d).getByText("2 of 4")).toBeTruthy();
    expect(within(d).getByText("When’s your birthday?")).toBeTruthy();
    expect(next(d).disabled).toBe(true);
    fireEvent.change(within(d).getByLabelText("Month"), { target: { value: "2" } });
    expect(within(within(d).getByLabelText("Day")).getAllByRole("option").at(-1)!.textContent).toBe("29");
    fireEvent.change(within(d).getByLabelText("Day"), { target: { value: "29" } });
    fireEvent.click(within(d).getByRole("button", { name: "Back" }));
    expect((within(d).getByLabelText("Your name") as HTMLInputElement).value).toBe("Jackson");
    fireEvent.click(next(d));
    fireEvent.click(next(d));

    expect(within(d).getByText("3 of 4")).toBeTruthy();
    expect(within(d).getByText("Where did you grow up?")).toBeTruthy();
    const field = within(d).getByLabelText("A place you grew up");
    fireEvent.change(field, { target: { value: "Gainesville" } });
    fireEvent.click(within(d).getByRole("button", { name: "Add" }));
    fireEvent.change(field, { target: { value: "Madrid" } });
    fireEvent.keyDown(field, { key: "Enter" });
    fireEvent.click(within(d).getByRole("button", { name: "Remove Madrid" }));
    fireEvent.change(field, { target: { value: "Atlanta" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(within(d).queryByText("Madrid")).toBeNull();
    fireEvent.click(next(d));

    expect(within(d).getByText("4 of 4")).toBeTruthy();
    expect(within(d).getByText("Let us nudge you")).toBeTruthy();
    expect(within(d).getByText("Most apps nudge you to keep scrolling. Ours only nudge you toward your people.")).toBeTruthy();
    expect(within(d).getByText("Never ads, never a feed, never anything to keep you here.")).toBeTruthy();
    fireEvent.click(within(d).getByRole("button", { name: "Turn on nudges" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "A few questions" })).toBeNull());
    await waitFor(() => expect(saved()).toEqual({ name: "Jackson", birthday: "02-29", places: ["Gainesville", "Atlanta"], done: true }));
    await waitFor(() => expect(nudges.saved.settings).toMatchObject({ reachOut: true, sunday: true }));
  });

  it("birthday and places can be skipped; Not now turns reach-out nudges off", async () => {
    const nudges = memoryNudges();
    render(app({ nudges }));
    const d = await questions();
    fireEvent.change(within(d).getByLabelText("Your name"), { target: { value: "Sam" } });
    fireEvent.click(next(d));
    fireEvent.click(within(d).getByRole("button", { name: "Skip" }));
    fireEvent.click(within(d).getByRole("button", { name: "Skip" }));
    fireEvent.click(within(d).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(saved()).toEqual({ name: "Sam", places: [], done: true }));
    await waitFor(() => expect(nudges.saved.settings.reachOut).toBe(false));
  });

  it("your name is on the letter, and Me shows it with where you grew up (ONB-24, ONB-26, ONB-28)", async () => {
    const first = render(app());
    await answerAll();
    await waitFor(() => expect(saved()?.done).toBe(true));
    fireEvent.click(within(document.querySelector("[role='group'][aria-label='Circles view']") as HTMLElement).getByRole("button", { name: "your circle" }));
    const phone = document.querySelector("[data-layout='phone']") as HTMLElement;
    await waitFor(() => expect(within(phone).getByRole("button", { name: /^Your mailbox/ }).getAttribute("aria-label")).toMatch(/a welcome letter/));
    fireEvent.click(within(phone).getByRole("button", { name: /^Your mailbox/ }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Your mailbox" })).getByRole("button", { name: "Open the welcome letter" }));
    expect(await screen.findByText("Hey Jackson,")).toBeTruthy();
    first.unmount();

    render(app({ tab: "Me" }));
    expect(await screen.findByText("Grew up in Gainesville and Atlanta")).toBeTruthy();
    expect(screen.getAllByText("Jackson").length).toBeGreaterThan(0);
  });
});

describe("who is asked (ONB-23)", () => {
  it("not before the intro is over, not with demo data, and never twice", async () => {
    const r = render(app({ shown: false }));
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "A few questions" })).toBeNull();
    r.unmount();

    render(app({ data: demoData }));
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "A few questions" })).toBeNull();
    cleanup();

    localStorage.setItem(aboutKey(""), JSON.stringify({ name: "Jackson", places: [], done: true }));
    render(app());
    await act(async () => {});
    expect(screen.queryByRole("dialog", { name: "A few questions" })).toBeNull();
  });

  it("a friend from an invite link answers first, then the tour starts (ONB-28)", async () => {
    render(app({ invite: encodeInvite({ id: "mine-maya", name: "Red Robin", colorId: "red", from: "Maya" }) }));
    await questions();
    expect(screen.queryByRole("dialog", { name: "Your tree’s planted" })).toBeNull();
    await answerAll();
    expect(await screen.findByRole("dialog", { name: "Your tree’s planted" })).toBeTruthy();
  });
});

describe("Your account, at the top (HOME-6)", () => {
  it("shows the first letter of your own name on every tab, and opens Me", async () => {
    localStorage.setItem(aboutKey(""), JSON.stringify({ name: "maya", places: [], done: true }));
    render(app());
    const faces = () => screen.getAllByRole("button", { name: /^Your (account|profile)$/ });
    const tab = (name: string) => fireEvent.click(within(screen.getAllByRole("navigation", { name: "Main" })[0]).getByRole("button", { name }));
    await waitFor(() => expect(faces()[0].textContent).toBe("M"));
    for (const name of ["Daily 5", "Archive", "Messages", "Me", "Circles"]) {
      tab(name);
      expect(faces().map((b) => b.textContent)).toEqual(faces().map(() => "M"));
    }
    fireEvent.click(faces()[0]);
    expect(within(screen.getAllByRole("navigation", { name: "Main" })[0]).getByRole("button", { name: "Me" }).getAttribute("aria-current")).toBe("page");
  });
});
