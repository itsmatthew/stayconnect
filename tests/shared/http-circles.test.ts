import { describe, expect, it, vi } from "vitest";
import { httpCircles } from "@/app/intro/shared/http-circles";
import { isInviteToken, photoGroups, problemOf, sharedGroup, sharedPeople, type SharedCircle } from "@/app/intro/shared/shared-circles";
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
  it("SHARE-10: photos and gifts aren't offered to shared circles", () => {
    expect(photoGroups([{ id: "local" }, { id: "g1" }], [sharedGroup(circle)])).toEqual([{ id: "local" }]);
  });
  it("SHARE-5: tells a server invite from an old link", () => {
    expect(isInviteToken(TOKEN)).toBe(true);
    expect(readInvite(TOKEN)).toBeNull();
    expect(isInviteToken(encodeInvite({ id: "mine-1", name: "Red Robin", colorId: "red" }))).toBe(false);
  });
});
