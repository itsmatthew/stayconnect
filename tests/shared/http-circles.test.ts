import { describe, expect, it, vi } from "vitest";
import { httpCircles } from "@/app/intro/shared/http-circles";
import { giftGroups, isInviteToken, photoGroups, problemOf, sharedChat, sharedGroup, sharedImageOf, sharedPhotoId, sharedPeople, type SharedCircle } from "@/app/intro/shared/shared-circles";
import { encodeInvite, readInvite } from "@/app/intro/onboarding/invite";

const answering = (status: number, body: unknown = {}) => vi.fn<typeof fetch>(async () => Response.json(body, { status }));
const TOKEN = "A".repeat(43);

describe("the real circles service", () => {
  it("SHARE-8: sends a message to its circle as JSON", async () => {
    const f = answering(201);
    await httpCircles(f).send("g 1", { id: "m1", text: "hi" });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/groups/g%201/messages");
    expect(init).toMatchObject({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: "m1", text: "hi" }) });
  });

  it("SHARE-5: joining sends no body and says which circle", async () => {
    const f = answering(200, { groupId: "g1", groupName: "Red Robin", joined: true });
    expect(await httpCircles(f).join(TOKEN)).toEqual({ circleId: "g1", name: "Red Robin", joined: true });
    expect(f.mock.calls[0][1]).not.toHaveProperty("body");
  });

  it.each([
    [400, "refused"],
    [401, "offline"],
    [404, "gone"],
    [409, "full"],
    [429, "slow-down"],
    [500, "offline"],
  ])("a %i is %s", async (status, problem) => {
    expect(await httpCircles(answering(status)).circles().catch(problemOf)).toBe(problem);
  });

  it("SHARE-11: sends a photo as a form, and tells an empty circle from a full one", async () => {
    const f = answering(201, { id: "p1" });
    const image = new Blob(["x"], { type: "image/jpeg" });
    await httpCircles(f).sendPhoto("g1", { id: "p1", caption: "hi", takenAt: Date.UTC(2019, 6, 2), fileDated: false, sealed: true, image });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/groups/g1/photos");
    expect(init).not.toHaveProperty("headers");
    const form = init!.body as FormData;
    expect(Object.fromEntries(["id", "caption", "takenAt", "fileDated", "sealed"].map((k) => [k, form.get(k)]))).toEqual({ id: "p1", caption: "hi", takenAt: "2019-07-02T00:00:00.000Z", fileDated: "no", sealed: "yes" });
    expect((form.get("photo") as File).size).toBe(1);
    expect(await httpCircles(answering(409, { error: "no_recipients" })).circles().catch(problemOf)).toBe("alone");
    expect(await httpCircles(answering(409, { error: "group_full" })).circles().catch(problemOf)).toBe("full");
  });

  it("RX-11, RX-14: sends a face or a classic as a form, and fetches each kind of image from its own place", async () => {
    const f = vi.fn(async () => new Response(null, { status: 204 }));
    const sent = answering(201, { id: "r1" });
    const image = new Blob(["x"], { type: "image/jpeg" });
    await httpCircles(sent).react("g1", { kind: "photo", id: "p1" }, { image, caught: true });
    await httpCircles(sent).react("g1", { kind: "message", id: "m1" }, { classicId: "c1" });
    const forms = sent.mock.calls.map(([url, init]) => [url, Object.fromEntries([...(init!.body as FormData)].filter(([k]) => k !== "photo"))]);
    expect(forms).toEqual([
      ["/api/groups/g1/reactions", { on: "photo", targetId: "p1", caught: "yes" }],
      ["/api/groups/g1/reactions", { on: "message", targetId: "m1", classicId: "c1" }],
    ]);
    const api = httpCircles(f as unknown as typeof fetch);
    await api.takeBack("r1");
    await api.removeClassic("c1");
    for (const kind of ["photo", "reaction", "classic"] as const) await api.image({ kind, id: "x" });
    expect((f.mock.calls as unknown as [string][]).map(([url]) => url)).toEqual(["/api/reactions/r1", "/api/classics/c1", "/api/memories/x/photo", "/api/reactions/x/photo", "/api/classics/x/photo"]);
  });

  it("no connection, or an answer that isn't JSON, is offline", async () => {
    expect(await httpCircles(async () => Promise.reject(new TypeError("x"))).circles().catch(problemOf)).toBe("offline");
    expect(await httpCircles(async () => new Response("<html>")).circles().catch(problemOf)).toBe("offline");
  });
});

describe("shared circles as the app draws them (SHARE-3)", () => {
  const circle: SharedCircle = {
    id: "g1",
    name: "Red <Robin>",
    role: "member",
    colorId: "red",
    logo: "badge",
    createdAt: "2026-11-01T12:00:00.000Z",
    joinedAt: "2026-11-02T12:00:00.000Z",
    members: [
      { id: "maya", displayName: "Maya", you: false },
      { id: "me", displayName: "Jo", you: true },
    ],
  };
  it("counts everyone, lists the others, and draws the logo", () => {
    const g = sharedGroup(circle);
    expect(g).toMatchObject({ id: "g1", colorId: "red", friendCount: 2, members: ["maya"], lastMemory: "Maya saved you a spot" });
    expect(g.logo).toMatch(/^data:image\/svg\+xml,/);
    expect(decodeURIComponent(g.logo!)).not.toContain("<Robin>");
    expect(sharedPeople([circle, circle]).map((p) => p.name)).toEqual(["Maya"]);
  });
  it("falls back when the server has no look, or one this app doesn't know", () => {
    expect(sharedGroup({ ...circle, colorId: null, logo: null }).palette).toBeDefined();
    expect(sharedGroup({ ...circle, colorId: "ultraviolet" }).palette).toBeDefined();
  });
  it("SHARE-10: gifts aren't offered to shared circles", () => {
    expect(giftGroups([{ id: "local" }, { id: "g1" }], [sharedGroup(circle)])).toEqual([{ id: "local" }]);
  });
  it("SHARE-11: with accounts, photos are offered only where someone would get them", () => {
    const groups = [{ members: [] }, { members: ["maya"] }];
    expect(photoGroups(groups, true)).toEqual([{ members: ["maya"] }]);
    expect(photoGroups(groups, false)).toEqual(groups);
  });
  it("SHARE-11: a photo becomes a memory in its circle's chat", () => {
    const photo = { id: "p1", groupId: "g1", senderId: "maya", mine: false, caption: "the lake", takenAt: "2019-07-02T15:00:00.000Z", fileDated: true, createdAt: "2026-11-03T12:00:00.000Z" };
    const [{ conversationId, message }] = sharedChat([], [photo]);
    expect(conversationId).toBe("group:g1");
    expect(message).toEqual({ id: "p1", kind: "memory", from: "maya", at: Date.parse(photo.createdAt), photoId: sharedPhotoId("p1"), takenAt: Date.parse(photo.takenAt), note: "the lake", fileDated: true });
    expect(sharedImageOf(sharedPhotoId("p1"))).toEqual({ kind: "photo", id: "p1" });
    expect(sharedImageOf("p1")).toBeUndefined();
  });
  it("SHARE-5: tells a server invite from an old link", () => {
    expect(isInviteToken(TOKEN)).toBe(true);
    expect(readInvite(TOKEN)).toBeNull();
    expect(isInviteToken(encodeInvite({ id: "mine-1", name: "Red Robin", colorId: "red" }))).toBe(false);
  });
});
