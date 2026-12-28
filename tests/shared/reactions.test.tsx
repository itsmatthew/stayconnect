import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AppClient } from "@/app/intro/app-client";
import { emptyData } from "@/app/intro/app-data";
import { AppShown } from "@/app/intro/app-shown";
import { openArchiveStore } from "@/app/intro/archive/archive-store";
import { CameraError, type Camera, type CameraProblem } from "@/app/intro/camera/camera";
import { openPhotoStore } from "@/app/intro/daily5/photo-store";
import { FACES_KEPT, openFaceStore } from "@/app/intro/messages/face-store";
import { openOrnamentStore } from "@/app/intro/ornaments/ornament-store";
import { fakeServer } from "./fake-server";

let n = 0;
beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A camera that shows a picture when `ready` is called, and counts how many are still on. */
function fakeCamera(problem?: CameraProblem) {
  const log = { opened: [] as string[], on: 0, snaps: [] as [number, boolean][], ready: () => {} };
  const camera: Camera = {
    open: async (facing) => {
      if (problem) throw new CameraError(problem);
      log.opened.push(facing);
      log.on++;
      let closed = false;
      return {
        show: () => new Promise<void>((r) => (log.ready = r)),
        snap: async (max, square) => (log.snaps.push([max, square]), new Blob(["face"], { type: "image/jpeg" })),
        close: () => {
          if (!closed) log.on--;
          closed = true;
        },
      };
    },
  };
  return { camera, log };
}

function started() {
  const server = fakeServer();
  server.names.jo = "Jo";
  server.circles.push({ id: "g1", name: "Red Robin", colorId: "red", logo: "crest", members: ["maya", "jo"] });
  server.messages.push({ id: "m1", groupId: "g1", senderId: "jo", text: "not it", createdAt: "2026-11-02T12:00:00.000Z" });
  return server;
}
async function openChat(server: ReturnType<typeof fakeServer>, camera: Camera, user = "maya") {
  const id = ++n;
  localStorage.setItem("nowandthen.about.v1", JSON.stringify({ name: user, places: [], done: true }));
  render(
    <AppShown.Provider value>
      <AppClient
        data={emptyData}
        openStore={() => openPhotoStore(`rx-photos-${id}`)}
        openArchive={() => openArchiveStore(`rx-archive-${id}`)}
        openOrnaments={() => openOrnamentStore(`rx-orn-${id}`)}
        openFaces={(u) => openFaceStore(`${id}-${u}`)}
        hasFace={async () => true}
        decode={async (f) => f}
        crop={async (b) => b}
        readCapture={async () => undefined}
        tourDelayMs={1e9}
        camera={camera}
        shared={{ account: { status: "in", userId: user }, signIn: () => {}, api: server.as(user), origin: "https://x.test" }}
      />
    </AppShown.Provider>,
  );
  await waitFor(() => expect(screen.getAllByText("Red Robin").length).toBeGreaterThan(0));
  fireEvent.click(screen.getAllByRole("button", { name: "Messages" })[0]);
  fireEvent.click((await screen.findAllByRole("button", { name: /Red Robin/ }))[0]);
  await screen.findByText("not it");
  return id;
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const file = () => ({ target: { files: [new File(["x"], "x.jpg", { type: "image/jpeg" })] } });
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
const LONG = { timeout: 4_000 };

describe("a photo right now (SHARE-12, RX-10)", () => {
  const openCamera = async () => {
    click("Send a photo");
    click(/Right now/);
    await settle();
  };

  it("SHARE-12: waits until you can see yourself, then two seconds later it's sent and the camera is off", async () => {
    const server = started();
    const { camera, log } = fakeCamera();
    await openChat(server, camera);
    await openCamera();
    screen.getByText("Opening your camera…");
    expect(log.opened).toEqual(["front"]);
    await act(async () => log.ready());
    screen.getByText("Sending to Red Robin in two seconds…");
    expect(server.photos).toEqual([]);
    await waitFor(() => expect(server.photos).toMatchObject([{ senderId: "maya", sealed: false, fileDated: false }]), LONG);
    // The square around what was on screen (RX-10).
    expect(log).toMatchObject({ on: 0, snaps: [[1200, true]] });
    await screen.findByLabelText(/^Memory from/);
  });

  it("SHARE-12: Cancel, or leaving the app, sends nothing; flipping starts over on the other camera", async () => {
    const server = started();
    const { camera, log } = fakeCamera();
    await openChat(server, camera);
    await openCamera();
    await act(async () => log.ready());
    click("Flip camera");
    await settle();
    screen.getByText("Opening your camera…");
    expect(log).toMatchObject({ opened: ["front", "back"], on: 1 });
    await act(async () => log.ready());
    click("Cancel");
    expect(log.on).toBe(0);
    await openCamera();
    await act(async () => log.ready());
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    hidden.mockRestore();
    expect(screen.queryByRole("dialog", { name: "Right now" })).toBeNull();
    await act(async () => void (await new Promise((r) => setTimeout(r, 2_500))));
    expect(log.snaps).toEqual([]);
    expect(server.photos).toEqual([]);
  });

  it("SHARE-12: with the camera refused it says so and points to the camera roll", async () => {
    await openChat(started(), fakeCamera("blocked").camera);
    await openCamera();
    await screen.findByText(/Your camera is off for this app.*You can still send one from your camera roll\./);
    click("Close");
    screen.getByLabelText("Message Red Robin");
  });
});

describe("reactions (docs/specs/reactions.md)", () => {
  it("RX-11, RX-12, RX-13: catch your face on a message; it shows on it, fans out, is kept, and can be taken back", async () => {
    const server = started();
    const { camera, log } = fakeCamera();
    const id = await openChat(server, camera);
    click("React to this message: not it");
    within(screen.getByRole("dialog", { name: "React" })).getByText("“not it”");
    click(/^Catch your face/);
    await settle();
    await act(async () => log.ready());
    screen.getByText("catching your reaction…");
    screen.getByText("Only Red Robin can see it, for 60 days.");
    await waitFor(() => expect(server.reactions).toMatchObject([{ targetId: "m1", on: "message", userId: "maya", caught: true }]), LONG);
    expect(log).toMatchObject({ on: 0, snaps: [[480, true]] });
    fireEvent.click(await screen.findByRole("button", { name: "See 1 reaction" }));
    const fan = screen.getByRole("dialog", { name: "1 reaction" });
    within(fan).getByRole("img", { name: "Your reaction" });
    within(fan).getByText("CAUGHT LIVE");
    const kept = await openFaceStore(`${id}-maya`);
    expect(await kept.all()).toMatchObject([{ caught: true }]);
    kept.close();
    click("Take yours back");
    await waitFor(() => expect(screen.queryByRole("button", { name: /^See/ })).toBeNull());
    expect(server.reactions).toEqual([]);
  });

  it("RX-13: a kept face can be used again, not as a live one, and taken out", async () => {
    const server = started();
    await openChat(server, fakeCamera().camera);
    click("React to this message: not it");
    fireEvent.change(screen.getByLabelText("Add a photo of yourself to your faces"), file());
    fireEvent.click(await screen.findByRole("button", { name: "React with photo 1" }));
    await waitFor(() => expect(server.reactions).toMatchObject([{ caught: false }]));
    click("React to this message: not it");
    fireEvent.click(await screen.findByRole("button", { name: "Take one out" }));
    click("Take out photo 1");
    await waitFor(() => expect(screen.queryByRole("button", { name: /photo 1/ })).toBeNull());
    expect(server.reactions).toHaveLength(1);
  });

  it("RX-14: a classic is everyone's: one adds it, another reacts with it, anyone takes it out", async () => {
    const server = started();
    await openChat(server, fakeCamera().camera, "jo");
    click("React to your message: not it");
    fireEvent.click(screen.getByRole("tab", { name: "Red Robin classics" }));
    fireEvent.change(screen.getByLabelText("Add an inside joke to Red Robin classics"), file());
    await screen.findByRole("button", { name: "React with photo 1" });
    cleanup();
    localStorage.clear();
    await openChat(server, fakeCamera().camera);
    click("React to this message: not it");
    fireEvent.click(screen.getByRole("tab", { name: "Red Robin classics" }));
    fireEvent.click(await screen.findByRole("button", { name: "React with photo 1" }));
    await waitFor(() => expect(server.reactions).toMatchObject([{ classicId: server.classics[0].id, userId: "maya" }]));
    click("React to this message: not it");
    fireEvent.click(screen.getByRole("tab", { name: "Red Robin classics" }));
    click("Take one out");
    click("Take out photo 1");
    await waitFor(() => expect(server.classics).toEqual([]));
  });

  it("RX-11: a friend's photo can be reacted to; one that doesn't send says so", async () => {
    const server = started();
    server.photos.push({ id: "p1", groupId: "g1", senderId: "jo", caption: "", takenAt: "2019-07-02T12:00:00.000Z", fileDated: false, createdAt: "2026-11-02T13:00:00.000Z", sealed: true, image: new Blob(["lake"]) });
    server.classics.push({ id: "c-old", groupId: "g1", image: new Blob(["c"]) });
    await openChat(server, fakeCamera().camera);
    const use = async () => {
      fireEvent.click(await screen.findByRole("button", { name: "React to this message: a photo from Jul 2, 2019" }));
      fireEvent.click(screen.getByRole("tab", { name: "Red Robin classics" }));
      click("React with photo 1");
    };
    server.state.offline = true;
    await use();
    await screen.findByText("Your reaction didn’t send. Tap the message to try again.");
    server.state.offline = false;
    await use();
    await waitFor(() => expect(server.reactions).toMatchObject([{ targetId: "p1", on: "photo" }]));
  });

  it("RX-13: the oldest face makes room", async () => {
    const store = await openFaceStore("room");
    for (let i = 0; i <= FACES_KEPT; i++) await store.add({ id: `f${i}`, caught: true, at: i, image: new Blob(["x"]) });
    const all = await store.all();
    expect(all).toHaveLength(FACES_KEPT);
    expect(all[0].id).toBe(`f${FACES_KEPT}`);
    expect(all.map((f) => f.id)).not.toContain("f0");
    store.close();
  });
});
