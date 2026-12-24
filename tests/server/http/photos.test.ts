import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGroup } from "../../../src/server/groups";
import type { PhotoDeps } from "../../../src/server/http/photos";
import { addMember, newTestDb } from "../helpers";
import { about, jpeg, memoryPhotos } from "../photo-helpers";

// The real route files, with the session, database and storage faked.
let current: PhotoDeps;
vi.mock("../../../src/app/api/deps", () => ({ deps: () => current }));
vi.mock("../../../src/app/api/photo-deps", () => ({ photoDeps: () => current }));

let user: string | null;
let g: string;
let p: ReturnType<typeof memoryPhotos>;
beforeEach(async () => {
  const { db } = await newTestDb();
  p = memoryPhotos();
  user = "alice";
  current = { db, getUserId: async () => user, photos: p.storage };
  g = (await createGroup(db, "alice", "Red Robin")).id;
  await addMember(db, g, "bea");
});

const FIELDS = { caption: " the lake ", takenAt: "2019-07-02T15:00:00.000Z", fileDated: "no", sealed: "no" };
const send = async (over: Record<string, string | Blob | null> = {}, { groupId = g, headers = {} }: { groupId?: string; headers?: Record<string, string> } = {}) => {
  const { POST } = await import("../../../src/app/api/groups/[id]/photos/route");
  const form = new FormData();
  const all = { id: crypto.randomUUID(), ...FIELDS, photo: new Blob([jpeg(about)], { type: "image/jpeg" }), ...over };
  for (const [k, v] of Object.entries(all)) if (v !== null) form.set(k, v);
  return POST(new Request("http://localhost/api/x", { method: "POST", body: form, headers }), { params: Promise.resolve({ id: groupId }) });
};
const read = async (id: string) => {
  const { GET } = await import("../../../src/app/api/memories/[id]/photo/route");
  return GET(new Request("http://localhost/api/x"), { params: Promise.resolve({ id }) });
};
const list = async () => (await import("../../../src/app/api/messages/route")).GET(new Request("http://localhost/api/messages"));

describe("sending and seeing a photo (API-28 to API-30)", () => {
  it("one person sends it, the other sees it and its image, with nothing private in either", async () => {
    const res = await send();
    expect(res.status).toBe(201);
    const { id } = await res.json();
    user = "bea";
    const { photos } = await (await list()).json();
    expect(photos).toEqual([{ id, groupId: g, senderId: "alice", mine: false, caption: "the lake", takenAt: FIELDS.takenAt, fileDated: false, createdAt: expect.any(String) }]);
    const image = await read(id);
    expect(image.status).toBe(200);
    expect(image.headers.get("content-type")).toBe("image/jpeg");
    expect(image.headers.get("cache-control")).toBe("private, no-store");
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(jpeg());
    user = "mallory";
    expect((await read(id)).status).toBe(404);
    expect((await read("nope")).status).toBe(404);
  });

  it("API-1, API-2, API-3: signed out, from another site, or not a form", async () => {
    user = null;
    expect((await send()).status).toBe(401);
    expect((await read(crypto.randomUUID())).status).toBe(401);
    user = "alice";
    expect((await send({}, { headers: { origin: "https://evil.test" } })).status).toBe(403);
    const { POST } = await import("../../../src/app/api/groups/[id]/photos/route");
    const asJson = new Request("http://localhost/api/x", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect((await POST(asJson, { params: Promise.resolve({ id: g }) })).status).toBe(415);
    expect(p.held.size).toBe(0);
  });

  it.each<[string, Record<string, string | Blob | null>, number]>([
    ["no photo", { photo: null }, 400],
    ["text for a photo", { photo: "hello" }, 400],
    ["not a JPEG", { photo: new Blob(["<svg onload=alert(1)>"], { type: "image/jpeg" }) }, 400],
    ["a bad id", { id: "nope" }, 400],
    ["a long caption", { caption: "x".repeat(501) }, 400],
    ["a bad date", { takenAt: "yesterday" }, 400],
    ["no answer on sealed", { sealed: null }, 400],
    ["too big", { photo: new Blob([new Uint8Array(3 * 1024 * 1024 + 1)]) }, 413],
  ])("API-29: %s is refused and stores nothing", async (_, over, status) => {
    expect((await send(over)).status).toBe(status);
    expect(p.held.size).toBe(0);
  });

  it("API-29: another circle is 404, and an empty one is 409 no_recipients", async () => {
    expect((await send({}, { groupId: crypto.randomUUID() })).status).toBe(404);
    const alone = (await createGroup(current.db, "alice", "Just me")).id;
    const res = await send({}, { groupId: alone });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "no_recipients" });
  });

  it("PHOTO-8: a cleanup that fails doesn't fail the send", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const { id } = await (await send()).json();
    await current.db.query("update memories set deleted_at = now() where id = $1::uuid", [id]);
    p.storage.remove = async () => Promise.reject(new Error("down"));
    expect((await send()).status).toBe(201);
    quiet.mockRestore();
  });
});
