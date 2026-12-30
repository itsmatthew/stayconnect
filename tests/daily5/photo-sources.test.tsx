import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AppClient } from "@/app/intro/app-client";
import { emptyData } from "@/app/intro/app-data";
import { openPhotoStore } from "@/app/intro/daily5/photo-store";
import { EXPORT_GUIDES, FAMILY_WAYS, SOURCE_IDS } from "@/components/daily5/guides";

// The four places Daily 5's photos come from, and their guides (docs/specs/photo-sources.md).

const NOW = new Date(2026, 11, 29, 12).getTime();
let n = 0;
let db: string;
beforeEach(() => {
  localStorage.clear();
  db = `sources-${++n}`;
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);
const app = () => render(<AppClient initialTab="Daily 5" data={emptyData} now={() => NOW} openStore={() => openPhotoStore(db)} hasFace={async () => true} decode={async (f) => f} />);
const group = (name: string) => screen.getByRole("group", { name });
const snap = (name: string) => new File([name], name, { type: "image/jpeg" });

describe("the four options (SRC-1, SRC-2)", () => {
  it("are My photos, Family folder, Snap Memories and Other, with the rest inside Other", () => {
    app();
    const names = screen.getAllByRole("group").map((g) => g.getAttribute("aria-label")).filter((l) => ["My photos", "Family folder", "Snap Memories", "Other"].includes(l!));
    expect(names).toEqual(["My photos", "Family folder", "Snap Memories", "Other"]);
    expect(screen.queryByRole("button", { name: /^Instagram/ })).toBeNull();
    fireEvent.click(within(group("Other")).getByRole("button", { name: "See all" }));
    for (const name of [/^Google Photos/, /^Facebook/, /^Instagram/]) expect(within(group("Other")).getByRole("button", { name })).toBeTruthy();
  });
});

describe("guides (SRC-3, SRC-8)", () => {
  it("every guide has its steps, a help page and when it was checked, and ends back here", () => {
    for (const id of SOURCE_IDS) {
      const g = EXPORT_GUIDES[id];
      expect(g.steps.at(-1)!.text).toMatch(/^Come back here and add the files/);
      expect(g.checked.help).toMatch(/^https:/);
      expect(g.checked.on).toMatch(/\d{4}$/);
    }
    for (const w of FAMILY_WAYS) expect(w.steps.at(-1)!.text).toContain("Choose photos");
  });

  it("Snap Memories: the steps, then your files join My photos and are counted on their own", async () => {
    app();
    fireEvent.click(within(group("Snap Memories")).getByRole("button", { name: "Show me how" }));
    const sheet = screen.getByRole("dialog", { name: "Snap Memories" });
    expect(within(sheet).getAllByRole("listitem")).toHaveLength(6);
    const input = within(sheet).getByLabelText("Add my files") as HTMLInputElement;
    await waitFor(() => expect(input.disabled).toBe(false));
    fireEvent.change(input, { target: { files: [snap("2019-06-01_a-main.jpg"), snap("2019-06-02_b-main.jpg")] } });
    await waitFor(() => expect(within(sheet).getByText(/^2 photos added\./)).toBeTruthy());
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    expect(within(group("Snap Memories")).getByText("2 photos")).toBeTruthy();
    expect(within(group("My photos")).getByText("0 photos")).toBeTruthy();
    expect(await screen.findAllByRole("article")).toHaveLength(2);
    expect(screen.getByText("Jun 1, 2019")).toBeTruthy();
  });

  it("Family folder: pick how, follow the steps, or go back for another way", () => {
    app();
    fireEvent.click(within(group("Family folder")).getByRole("button", { name: "Show me how" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Family photos" })).getByRole("button", { name: /From a Mac to an iPhone/ }));
    const steps = screen.getByRole("dialog", { name: "From a Mac to an iPhone" });
    expect(within(steps).getByText(/Everyone for 10 Minutes/)).toBeTruthy();
    fireEvent.click(within(steps).getByRole("button", { name: "Another way" }));
    expect(screen.getByRole("dialog", { name: "Family photos" })).toBeTruthy();
  });
});

describe("asking for old photos (SRC-9)", () => {
  it("shows with few photos, goes to the four options, and stays closed once closed", async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    window.matchMedia ??= vi.fn(() => ({ matches: true })) as unknown as typeof window.matchMedia;
    const first = app();
    const ask = await screen.findByRole("region", { name: "Add your old photos" });
    fireEvent.click(within(ask).getByRole("button", { name: "Add your photos" }));
    expect(scroll).toHaveBeenCalled();
    fireEvent.click(within(ask).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("region", { name: "Add your old photos" })).toBeNull();
    first.unmount();
    app();
    await waitFor(() => expect((within(group("My photos")).getByLabelText("Choose photos") as HTMLInputElement).disabled).toBe(false));
    expect(screen.queryByRole("region", { name: "Add your old photos" })).toBeNull();
  });

  it("doesn't show with plenty of photos", async () => {
    const store = await openPhotoStore(db);
    for (let i = 0; i < 50; i++) await store.add({ pool: "mine", fileKey: `${i}`, takenAt: 1e12, image: new Blob(["x"]) });
    store.close();
    app();
    expect(await screen.findAllByRole("article")).toHaveLength(5);
    expect(screen.queryByRole("region", { name: "Add your old photos" })).toBeNull();
  });
});
