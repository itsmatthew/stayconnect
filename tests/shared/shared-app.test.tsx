import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { AppClient } from "@/app/intro/app-client";
import { emptyData } from "@/app/intro/app-data";
import { AppShown } from "@/app/intro/app-shown";
import { openArchiveStore } from "@/app/intro/archive/archive-store";
import { openPhotoStore } from "@/app/intro/daily5/photo-store";
import type { Share } from "@/app/intro/mail/mail";
import { openOrnamentStore } from "@/app/intro/ornaments/ornament-store";
import { SharedError, type CirclesApi, type SharedCircle, type SharedMessage, type SharedPhoto, type SharedService } from "@/app/intro/shared/shared-circles";
import { photoWait, useSharedCircles } from "@/app/intro/shared/use-shared-circles";
import { initialChatState } from "@/app/intro/messages/conversations";

const CHAT = initialChatState([]);
const NOTHING = () => {};
let n = 0;
beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

const TOKEN = "B".repeat(43);
/** One server, seen by whoever `as(user)` is. */
function fakeServer() {
  const names: Record<string, string> = {};
  const circles: { id: string; name: string; colorId: string; logo: SharedCircle["logo"]; members: string[] }[] = [];
  const messages: Omit<SharedMessage, "mine">[] = [];
  const photos: (Omit<SharedPhoto, "mine"> & { sealed: boolean; image: Blob })[] = [];
  const state = { offline: false };
  const as = (user: string): CirclesApi => {
    const up = <T,>(v: () => T) => async () => {
      if (state.offline) throw new SharedError("offline");
      return v();
    };
    const mine = () => circles.filter((c) => c.members.includes(user));
    return {
      circles: up(() =>
        mine().map((c) => ({
          ...c,
          role: c.members[0] === user ? ("owner" as const) : ("member" as const),
          createdAt: "2026-11-01T12:00:00.000Z",
          joinedAt: "2026-11-01T12:00:00.000Z",
          members: c.members.map((id) => ({ id, displayName: names[id] ?? "Someone", you: id === user })),
        })),
      ),
      messages: up(() => ({
        messages: messages.filter((m) => mine().some((c) => c.id === m.groupId)).map((m) => ({ ...m, mine: m.senderId === user })),
        photos: photos.filter((p) => mine().some((c) => c.id === p.groupId) && (p.senderId !== user || !p.sealed)).map((p) => ({ ...p, mine: p.senderId === user })),
      })),
      sendPhoto: (groupId, p) =>
        up(() => void photos.push({ id: p.id, caption: p.caption, fileDated: p.fileDated, sealed: p.sealed, image: p.image, groupId, senderId: user, takenAt: new Date(p.takenAt).toISOString(), createdAt: new Date().toISOString() }))(),
      image: (id) => up(() => photos.find((p) => p.id === id)!.image)(),
      setName: (name) => up(() => void (names[user] = name))(),
      create: (look) =>
        up(() => {
          circles.push({ id: `g${circles.length + 1}`, ...look, members: [user] });
          return { id: `g${circles.length}` };
        })(),
      update: (id, change) => up(() => void Object.assign(circles.find((c) => c.id === id)!, change))(),
      invite: () => up(() => TOKEN)(),
      join: (token) =>
        up(() => {
          if (token !== TOKEN) throw new SharedError("gone");
          const c = circles[0];
          const joined = !c.members.includes(user);
          if (joined) c.members.push(user);
          return { circleId: c.id, name: c.name, joined };
        })(),
      send: (groupId, m) =>
        up(() => {
          photos.forEach((p) => p.groupId === groupId && p.senderId !== user && (p.sealed = false));
          if (!messages.some((x) => x.id === m.id)) messages.push({ ...m, groupId, senderId: user, createdAt: new Date().toISOString() });
        })(),
    };
  };
  return { as, circles, messages, photos, names, state };
}

type Opts = { user: string; name: string; signedIn?: boolean; token?: string; share?: Share; clear?: () => void };
function open(server: ReturnType<typeof fakeServer>, { user, name, signedIn = true, token, share, clear = () => {} }: Opts) {
  const id = ++n;
  localStorage.setItem("nowandthen.about.v1", JSON.stringify({ name, places: [], done: true }));
  const signIn = vi.fn();
  const api = server.as(user);
  const props = {
    data: emptyData,
    openStore: () => openPhotoStore(`sh-photos-${id}`),
    openArchive: () => openArchiveStore(`sh-archive-${id}`),
    openOrnaments: () => openOrnamentStore(`sh-orn-${id}`),
    hasFace: async () => true,
    decode: async (f: File) => f,
    readCapture: async () => undefined,
    share: () => share ?? { share: async () => "shared" as const },
    inviteLink: { read: () => token ?? null, clear },
    // The tour has its own tests; here it would only be in the way.
    tourDelayMs: 1e9,
  };
  const service = (inNow: boolean): SharedService => ({ account: inNow ? { status: "in", userId: user } : { status: "out" }, signIn, api, origin: "https://x.test" });
  const ui = (s: SharedService) => (
    <AppShown.Provider value>
      <AppClient {...props} shared={s} />
    </AppShown.Provider>
  );
  const view = render(ui(service(signedIn)));
  return { signIn, become: (inNow: boolean) => view.rerender(ui(service(inNow))) };
}
const toTab = (name: string) => fireEvent.click(screen.getAllByRole("button", { name })[0]);
const started = (server: ReturnType<typeof fakeServer>, ...members: string[]) => server.circles.push({ id: "g1", name: "Red Robin", colorId: "red", logo: "crest", members });
async function openThread() {
  await waitFor(() => expect(screen.getAllByText("Red Robin").length).toBeGreaterThan(0));
  toTab("Messages");
  fireEvent.click((await screen.findAllByRole("button", { name: /Red Robin/ }))[0]);
  return screen.findByLabelText("Message Red Robin");
}
const say = (box: HTMLElement, text: string) => {
  fireEvent.change(box, { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
};
/** The app came back on screen, which looks for news at once (SHARE-7). */
const comeBack = () => act(async () => void document.dispatchEvent(new Event("visibilitychange")));

describe("joining (SHARE-5)", () => {
  it("asks you to sign in, joins once you have, and keeps the invite until then", async () => {
    const server = fakeServer();
    started(server, "maya");
    const clear = vi.fn();
    const app = open(server, { user: "jo", name: "Jo", signedIn: false, token: TOKEN, clear });
    fireEvent.click(await screen.findByRole("button", { name: "Take your spot" }));
    expect(app.signIn).toHaveBeenCalledOnce();
    expect(clear).not.toHaveBeenCalled();
    expect(server.circles[0].members).toEqual(["maya"]);
    app.become(true);
    await waitFor(() => expect(server.circles[0].members).toEqual(["maya", "jo"]));
    await waitFor(() => expect(screen.queryByText("Your spot’s saved.")).toBeNull());
    expect(clear).toHaveBeenCalled();
    await waitFor(() => expect(screen.getAllByText("Red Robin").length).toBeGreaterThan(0));
    expect(server.names.jo).toBe("Jo");
  });

  it("says so when the invite has run out, and lets you close it", async () => {
    open(fakeServer(), { user: "jo", name: "Jo", token: "C".repeat(43) });
    fireEvent.click(await screen.findByRole("button", { name: "Take your spot" }));
    await screen.findByText("This invite has run out. Ask your friend for a new one.");
    expect(screen.queryByRole("button", { name: "Take your spot" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("Your spot’s saved.")).toBeNull();
  });
});

describe("chatting (SHARE-7, SHARE-8)", () => {
  it("what one person sends, the other reads, with their name", async () => {
    const server = fakeServer();
    started(server, "maya", "jo");
    open(server, { user: "maya", name: "Maya" });
    say(await openThread(), "made it!");
    await screen.findByText("Delivered");
    expect(server.messages).toMatchObject([{ groupId: "g1", senderId: "maya", text: "made it!" }]);

    cleanup();
    localStorage.clear();
    open(server, { user: "jo", name: "Jo" });
    await openThread();
    await screen.findByText("made it!");
    expect(screen.getAllByText("Maya").length).toBeGreaterThan(0);
  });

  it("with no connection it says so, and sends when you're back", async () => {
    const server = fakeServer();
    started(server, "maya", "jo");
    open(server, { user: "maya", name: "Maya" });
    const box = await openThread();
    server.state.offline = true;
    say(box, "hello?");
    await screen.findByText("Not sent yet. We’ll keep trying.");
    expect(screen.queryByText("Delivered")).toBeNull();
    server.state.offline = false;
    await comeBack();
    await screen.findByText("Delivered");
    expect(server.messages).toHaveLength(1);
  });
});

describe("photos (SHARE-11, SHARE-12)", () => {
  /** One old photo in the pool of the next app opened, picked for Daily 5. */
  async function withPhoto() {
    const store = await openPhotoStore(`sh-photos-${n + 1}`);
    await store.add({ pool: "mine", fileKey: "lake", takenAt: new Date(2019, 6, 2).getTime(), image: new Blob(["lake"], { type: "image/jpeg" }) });
    store.close();
  }
  async function sendFromDaily5(note: string) {
    await waitFor(() => expect(screen.getAllByText("Red Robin").length).toBeGreaterThan(0));
    toTab("Daily 5");
    fireEvent.click((await screen.findAllByRole("button", { name: "Send this photo to someone" }))[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Send to Red Robin" }));
    screen.getByText(/Only this photo leaves your phone/);
    fireEvent.change(screen.getByLabelText(/something specific you remember/), { target: { value: note } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
  }

  it("SHARE-11: a Daily 5 photo reaches a friend, and shows for its sender only once they answer", async () => {
    const server = fakeServer();
    started(server, "maya", "jo");
    await withPhoto();
    open(server, { user: "maya", name: "Maya" });
    await sendFromDaily5("the lake");
    await waitFor(() => expect(server.photos).toMatchObject([{ groupId: "g1", senderId: "maya", caption: "the lake", sealed: true }]));
    toTab("Circles");
    await openThread();
    await comeBack();
    expect(screen.queryByText("the lake")).toBeNull();

    cleanup();
    localStorage.clear();
    open(server, { user: "jo", name: "Jo" });
    const box = await openThread();
    await screen.findByText("the lake");
    await waitFor(() => expect(document.querySelector("figure img")).toBeTruthy());
    say(box, "that night!");
    await screen.findByText("Delivered");

    cleanup();
    localStorage.clear();
    open(server, { user: "maya", name: "Maya" });
    await openThread();
    await screen.findByText("the lake");
  });

  it("SHARE-11: with no connection it says so once, waits, and sends later", async () => {
    const server = fakeServer();
    started(server, "maya", "jo");
    await withPhoto();
    open(server, { user: "maya", name: "Maya" });
    await waitFor(() => expect(screen.getAllByText("Red Robin").length).toBeGreaterThan(0));
    server.state.offline = true;
    await sendFromDaily5("later");
    await screen.findByText("Your photo hasn’t gone out yet. We’ll keep trying while the app is open.");
    server.state.offline = false;
    await comeBack();
    expect(server.photos).toHaveLength(0); // still inside the 5 second wait
    const later = Date.now() + photoWait(1);
    vi.spyOn(Date, "now").mockReturnValue(later);
    await comeBack();
    await screen.findByText("Your photo made it there.");
    expect(server.photos).toHaveLength(1);
    vi.restoreAllMocks();
  });

  it("SHARE-11: a circle with nobody else in it isn't offered", async () => {
    const server = fakeServer();
    started(server, "maya");
    await withPhoto();
    open(server, { user: "maya", name: "Maya" });
    await waitFor(() => expect(screen.getAllByText("Red Robin").length).toBeGreaterThan(0));
    toTab("Daily 5");
    fireEvent.click((await screen.findAllByRole("button", { name: "Send this photo to someone" }))[0]);
    await screen.findByText("Photos can go to a circle once a friend has joined.");
  });

  it("SHARE-12: a photo from the chat shows at once, and a failed one says so", async () => {
    const server = fakeServer();
    started(server, "maya", "jo");
    open(server, { user: "maya", name: "Maya" });
    await openThread();
    const pick = () => fireEvent.change(screen.getByLabelText("Send a photo"), { target: { files: [new File(["x"], "x.jpg", { type: "image/jpeg", lastModified: Date.UTC(2020, 0, 5, 12) })] } });
    server.state.offline = true;
    pick();
    await screen.findByText("Your photo didn’t send. Tap the camera to try again.");
    server.state.offline = false;
    pick();
    await screen.findByLabelText("Memory from Jan 5, 2020");
    expect(server.photos).toMatchObject([{ sealed: false, fileDated: true }]);
    expect(screen.queryByText(/Tap the camera/)).toBeNull();
  });
});

describe("signing out (SHARE-2)", () => {
  it("takes the circles and messages off this device", async () => {
    const server = fakeServer();
    started(server, "maya");
    const app = open(server, { user: "maya", name: "Maya" });
    say(await openThread(), "secret plan");
    await screen.findByText("Delivered");
    app.become(false);
    await waitFor(() => expect(JSON.stringify({ ...localStorage })).not.toContain("secret plan"));
    expect(screen.queryByText("Red Robin")).toBeNull();
  });
});

describe("starting and inviting (SHARE-4, SHARE-9)", () => {
  /** Through the tree on Home to the invite step. */
  async function toInvite() {
    fireEvent.click((await screen.findAllByRole("button", { name: /start a circle/i }))[0]);
    const flow = () => screen.getByRole("dialog", { name: /Start a circle|Pick a logo|Now & then|Your invite|is live/ });
    fireEvent.change(within(flow()).getByRole("textbox"), { target: { value: "Red Robin" } });
    for (let i = 0; i < 6 && !within(flow()).queryByRole("button", { name: "Share invite" }); i++) fireEvent.click(within(flow()).getByRole("button", { name: /^(Next|Skip|Make|Continue|See)/ }));
    return within(flow()).getByRole("button", { name: "Share invite" });
  }

  it("asks for a sign-in first and keeps what you made; a cancelled share never makes a second circle", async () => {
    const server = fakeServer();
    const shared: string[] = [];
    let answer: "cancelled" | "shared" = "cancelled";
    const share: Share = { share: async ({ url }) => (shared.push(url!), answer) };
    const app = open(server, { user: "maya", name: "Maya", signedIn: false, share });
    const button = await toInvite();
    fireEvent.click(button);
    expect(app.signIn).toHaveBeenCalledOnce();
    expect(server.circles).toHaveLength(0);
    app.become(true);
    fireEvent.click(screen.getByRole("button", { name: "Share invite" }));
    await screen.findByText("Your link is ready. Tap Share invite to send it.");
    answer = "shared";
    fireEvent.click(screen.getByRole("button", { name: "Share invite" }));
    await screen.findByText("Red Robin is live");
    expect(server.circles).toHaveLength(1);
    expect(server.circles[0].name).toBe("Red Robin");
    expect(shared).toEqual([`https://x.test/intro?invite=${TOKEN}`, `https://x.test/intro?invite=${TOKEN}`]);
    expect(localStorage.getItem("nowandthen.circles.v1") ?? "").not.toContain("Red Robin");
  });

  it.each([
    ["maya", true],
    ["jo", false],
  ])("Invite someone: %s sees it is %s", async (user, sees) => {
    const server = fakeServer();
    started(server, "maya", "jo");
    open(server, { user, name: user });
    await openThread();
    fireEvent.click(screen.getAllByRole("button", { name: "Open Red Robin profile" })[0]);
    await screen.findByRole("main", { name: "Red Robin profile" });
    expect(!!screen.queryByRole("button", { name: "Invite someone" })).toBe(sees);
  });
});

describe("one circle per draft (SHARE-4)", () => {
  it("sharing again after changing the name updates the circle instead of making another", async () => {
    const server = fakeServer();
    const service: SharedService = { account: { status: "in", userId: "maya" }, signIn: () => {}, api: server.as("maya"), origin: "https://x.test" };
    const { result } = renderHook(() => useSharedCircles(service, { store: null, onNotice: NOTHING, name: "Maya", inMessages: false, chat: CHAT, dispatch: NOTHING }));
    const first = await act(() => result.current.start("draft", { name: "Robin", colorId: "red", logo: "crest" }));
    const second = await act(() => result.current.start("draft", { name: "Red Robin", colorId: "red", logo: "badge" }));
    expect(second).toEqual(first);
    expect(server.circles).toMatchObject([{ name: "Red Robin", logo: "badge" }]);
  });
});

describe("the switch (SHARE-1)", () => {
  it("SHARE-1: without the service, an invite token opens the app as usual", async () => {
    localStorage.setItem("nowandthen.about.v1", JSON.stringify({ name: "Jo", places: [], done: true }));
    const id = ++n;
    render(
      <AppShown.Provider value>
        <AppClient data={emptyData} openStore={() => openPhotoStore(`sh-p-${id}`)} openArchive={() => openArchiveStore(`sh-a-${id}`)} openOrnaments={() => openOrnamentStore(`sh-o-${id}`)} hasFace={async () => true} inviteLink={{ read: () => TOKEN, clear: () => {} }} />
      </AppShown.Provider>,
    );
    await screen.findAllByRole("button", { name: /start a circle/i });
    expect(screen.queryByText("Your spot’s saved.")).toBeNull();
  });
});
