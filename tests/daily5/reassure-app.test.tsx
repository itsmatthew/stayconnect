import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { AppClient } from "@/app/intro/app-client";
import { openPhotoStore, type PhotoStore } from "@/app/intro/daily5/photo-store";
import { demoData } from "@/app/intro/app-data";
import { localSendHistory, REASSURANCES, STUDY_LINE } from "@/app/intro/daily5/reassure";

const NOW = new Date(2026, 9, 14, 12).getTime();
const OLD = new Date(2021, 4, 1).getTime();
let n = 0;
let dbName: string;
let store: PhotoStore;

beforeEach(async () => {
  localStorage.clear();
  let u = 0;
  URL.createObjectURL = vi.fn(() => `blob:${++u}`);
  URL.revokeObjectURL = vi.fn();
  dbName = `reassure-test-${++n}`;
  store = await openPhotoStore(dbName);
  for (let i = 0; i < 6; i++) await store.add({ pool: "mine", fileKey: `m${i}`, takenAt: OLD + i, image: new Blob([`m${i}`]) });
});
afterEach(() => {
  cleanup();
  store.close();
});

const renderDaily5 = () => render(<AppClient initialTab="Daily 5" data={demoData} now={() => NOW} openStore={() => openPhotoStore(dbName)} hasFace={async () => true} />);
const openSheet = async () => {
  const cards = await screen.findAllByRole("article");
  fireEvent.click(within(cards[0]).getByRole("button", { name: "Send this photo to someone" }));
  return screen.getByRole("dialog", { name: "Send this to…" });
};
const lineIn = (sheet: HTMLElement) => REASSURANCES.find((l) => within(sheet).queryByText(l));

describe("the reassurance line, wired (D5-15)", () => {
  it("shows on a first send, and a send is counted", async () => {
    renderDaily5();
    const sheet = await openSheet();
    expect(lineIn(sheet)).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Send to Work Mates" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Send" }));
    expect(localSendHistory(demoData.storageSuffix).load()).toEqual({ sends: 1, hesitated: false });
  });

  it("after closing without sending, the next sheet shows the studies line", async () => {
    localSendHistory(demoData.storageSuffix).save({ sends: 40, hesitated: false });
    renderDaily5();
    fireEvent.click(within(await openSheet()).getByRole("button", { name: "Cancel" }));
    expect(lineIn(await openSheet())).toBe(STUDY_LINE);
  });
});
