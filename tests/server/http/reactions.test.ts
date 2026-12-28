import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGroup } from "../../../src/server/groups";
import type { PhotoDeps } from "../../../src/server/http/photos";
import { sendMessage } from "../../../src/server/messages";
import { MAX_REACTION_BYTES } from "../../../src/server/reactions";
import { addMember, newTestDb } from "../helpers";
import { jpeg, memoryPhotos } from "../photo-helpers";

// The real route files, with the session, database and storage faked.
let current: PhotoDeps;
vi.mock("../../../src/app/api/deps", () => ({ deps: () => current }));
vi.mock("../../../src/app/api/photo-deps", () => ({ photoDeps: () => current }));

let user: string | null;
let g: string;
let said: string;
beforeEach(async () => {
  const { db } = await newTestDb();
  user = "bea";
  current = { db, getUserId: async () => user, photos: memoryPhotos().storage };
  g = (await createGroup(db, "alice", "Red Robin")).id;
  await addMember(db, g, "bea");
  said = (await sendMessage(db, "alice", { id: crypto.randomUUID(), groupId: g, text: "not it" })).id;
});

const at = (id: string) => ({ params: Promise.resolve({ id }) });
const picture = () => new Blob([jpeg()], { type: "image/jpeg" });
const upload = (fields: Record<string, string | Blob>) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return new Request("http://localhost/api/x", { method: "POST", body: form });
};
const bare = (method = "GET", headers = {}) => new Request("http://localhost/api/x", { method, headers });
const react = async (fields: Record<string, string | Blob> = {}) => (await import("../../../src/app/api/groups/[id]/reactions/route")).POST(upload({ on: "message", targetId: said, ...fields }), at(g));
const addClassic = async (fields: Record<string, string | Blob>) => (await import("../../../src/app/api/groups/[id]/classics/route")).POST(upload(fields), at(g));
const news = async () => (await (await import("../../../src/app/api/messages/route")).GET(bare())).json();

describe("reactions and classics (API-31 to API-36)", () => {
  it("API-31, API-33, API-32: react, see it, take it back", async () => {
    const res = await react({ photo: picture(), caught: "yes" });
    expect(res.status).toBe(201);
    const { id } = await res.json();
    expect((await news()).reactions).toEqual([{ id, targetId: said, userId: "bea", mine: true, classicId: null, caught: true }]);
    user = "alice";
    const { GET } = await import("../../../src/app/api/reactions/[id]/photo/route");
    const image = await GET(bare(), at(id));
    expect(image.status).toBe(200);
    expect(image.headers.get("content-type")).toBe("image/jpeg");
    expect(image.headers.get("cache-control")).toBe("private, no-store");
    const { DELETE } = await import("../../../src/app/api/reactions/[id]/route");
    expect((await DELETE(bare("DELETE"), at(id))).status).toBe(404);
    user = "bea";
    expect((await DELETE(bare("DELETE", { origin: "https://evil.test" }), at(id))).status).toBe(403);
    expect((await DELETE(bare("DELETE"), at(id))).status).toBe(204);
    expect((await news()).reactions).toEqual([]);
  });

  it("API-34 to API-36: a classic can be added, seen, reacted with and removed", async () => {
    const { id } = await (await addClassic({ photo: picture() })).json();
    expect((await news()).classics).toEqual([{ id, groupId: g }]);
    expect((await (await import("../../../src/app/api/classics/[id]/photo/route")).GET(bare(), at(id))).status).toBe(200);
    expect((await react({ classicId: id })).status).toBe(201);
    expect((await news()).reactions).toMatchObject([{ classicId: id, caught: false }]);
    expect((await (await import("../../../src/app/api/classics/[id]/route")).DELETE(bare("DELETE"), at(id))).status).toBe(204);
    expect(await news()).toMatchObject({ classics: [], reactions: [] });
  });

  it("API-31, API-34: bad uploads are refused", async () => {
    expect((await react()).status).toBe(400);
    expect((await react({ photo: picture(), classicId: crypto.randomUUID() })).status).toBe(400);
    expect((await react({ photo: picture(), targetId: "nope" })).status).toBe(400);
    expect((await react({ photo: new Blob(["<svg/>"]) })).status).toBe(400);
    expect((await react({ photo: new Blob([new Uint8Array(MAX_REACTION_BYTES + 1)]) })).status).toBe(413);
    expect((await react({ photo: picture(), targetId: crypto.randomUUID() })).status).toBe(404);
    expect((await addClassic({})).status).toBe(400);
  });
});
