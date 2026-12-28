import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Deps } from "../../../src/server/http/kit";
import { newTestDb } from "../helpers";

// The real route files, with only the session and database faked: two friends make a circle and talk in it.
let current: Deps;
vi.mock("../../../src/app/api/deps", () => ({ deps: () => current }));

let user: string;
beforeEach(async () => {
  const { db } = await newTestDb();
  user = "alice";
  current = { db, getUserId: async () => user };
});
const req = (method: string, body?: unknown) =>
  new Request("http://localhost/api/x", { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = <T,>(params: T) => ({ params: Promise.resolve(params) });
const routes = async () => ({
  groups: await import("../../../src/app/api/groups/route"),
  group: await import("../../../src/app/api/groups/[id]/route"),
  invites: await import("../../../src/app/api/groups/[id]/invites/route"),
  join: await import("../../../src/app/api/invites/[token]/join/route"),
  send: await import("../../../src/app/api/groups/[id]/messages/route"),
  messages: await import("../../../src/app/api/messages/route"),
  me: await import("../../../src/app/api/me/route"),
});

describe("shared circles, end to end (API-24 to API-28)", () => {
  it("two people name themselves, share a circle by invite, and chat", async () => {
    const r = await routes();
    expect((await r.me.PATCH(req("PATCH", { displayName: " Alice " }))).status).toBe(200);
    const { id } = await (await r.groups.POST(req("POST", { name: "Red Robin", colorId: "red", logo: "crest" }))).json();
    const { token } = await (await r.invites.POST(req("POST", { maxUses: 20 }), ctx({ id }))).json();

    user = "bea";
    await r.me.PATCH(req("PATCH", { displayName: "Bea" }));
    expect((await (await r.join.POST(req("POST"), ctx({ token }))).json()).groupId).toBe(id);
    const { groups } = await (await r.groups.GET(req("GET"))).json();
    expect(groups[0]).toMatchObject({ name: "Red Robin", colorId: "red", logo: "crest" });
    expect(groups[0].members).toEqual([
      { id: "alice", displayName: "Alice", you: false },
      { id: "bea", displayName: "Bea", you: true },
    ]);

    const messageId = crypto.randomUUID();
    const sent = await r.send.POST(req("POST", { id: messageId, text: "made it!" }), ctx({ id }));
    expect(sent.status).toBe(201);
    expect(await sent.json()).toMatchObject({ id: messageId, mine: true, text: "made it!" });

    user = "alice";
    const { messages } = await (await r.messages.GET(req("GET"))).json();
    expect(messages).toEqual([{ id: messageId, groupId: id, senderId: "bea", mine: false, text: "made it!", createdAt: expect.any(String) }]);
    expect((await r.group.PATCH(req("PATCH", { name: "Robins" }), ctx({ id }))).status).toBe(200);
    expect((await (await r.groups.GET(req("GET"))).json()).groups[0].name).toBe("Robins");

    user = "mallory";
    expect((await r.send.POST(req("POST", { id: crypto.randomUUID(), text: "hi" }), ctx({ id }))).status).toBe(404);
    expect((await r.group.PATCH(req("PATCH", { name: "x" }), ctx({ id }))).status).toBe(404);
    expect((await (await r.messages.GET(req("GET"))).json()).messages).toEqual([]);
  });

  it("bad input is 400", async () => {
    const r = await routes();
    const { id } = await (await r.groups.POST(req("POST", { name: "Red Robin" }))).json();
    const mid = crypto.randomUUID();
    for (const res of [
      await r.me.PATCH(req("PATCH", { displayName: "  " })),
      await r.me.PATCH(req("PATCH", { displayName: "x".repeat(51) })),
      await r.groups.POST(req("POST", { name: "x", colorId: "Red; drop" })),
      await r.groups.POST(req("POST", { name: "x", logo: "neon" })),
      await r.group.PATCH(req("PATCH", {}), ctx({ id })),
      await r.send.POST(req("POST", { id: mid, text: " " }), ctx({ id })),
      await r.send.POST(req("POST", { id: mid, text: "x".repeat(2001) }), ctx({ id })),
      await r.send.POST(req("POST", { id: "nope", text: "x" }), ctx({ id })),
    ])
      expect(res.status).toBe(400);
  });
});
