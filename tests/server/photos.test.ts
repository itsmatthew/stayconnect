import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../src/server/db";
import { NoRecipientsError, NotFoundError, RateLimitedError } from "../../src/server/errors";
import { createGroup } from "../../src/server/groups";
import { deleteMemory } from "../../src/server/memories";
import { sendMessage } from "../../src/server/messages";
import { BadPhotoError, listPhotos, PHOTOS_PER_DAY, purgePhotos, readPhoto, sendPhoto, stripJpeg, type NewPhoto } from "../../src/server/photos";
import { addMember, newTestDb, removeMember } from "./helpers";
import { about, jpeg, memoryPhotos } from "./photo-helpers";

const TAKEN = new Date("2019-07-02T15:00:00.000Z");

describe("stripJpeg (PHOTO-2)", () => {
  it("PHOTO-2: removes everything written about the picture and keeps the picture", () => {
    expect(stripJpeg(jpeg(about))).toEqual(stripJpeg(jpeg()));
    expect(stripJpeg(jpeg())).toEqual(jpeg());
    expect(new TextDecoder("latin1").decode(stripJpeg(jpeg(about)))).not.toMatch(/GPS|city|comment/);
  });
  it("PHOTO-2: drops anything hidden after the picture", () => {
    expect(stripJpeg(new Uint8Array([...jpeg(), 7, 7, 7]))).toEqual(jpeg());
  });
  it.each([
    ["nothing", new Uint8Array()],
    ["a PNG", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4])],
    ["cut short", jpeg().subarray(0, 12)],
    ["missing its end", jpeg().subarray(0, jpeg().length - 2)],
    ["a segment longer than the file", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff, 1])],
  ])("PHOTO-2: refuses %s", (_, bytes) => {
    expect(() => stripJpeg(bytes)).toThrow(BadPhotoError);
  });
});

describe("circle photos (docs/specs/circle-photos-backend.md)", () => {
  let db: Db;
  let g: string;
  let p: ReturnType<typeof memoryPhotos>;
  beforeEach(async () => {
    ({ db } = await newTestDb());
    p = memoryPhotos();
    g = (await createGroup(db, "alice", "Red Robin")).id;
    await addMember(db, g, "bea");
  });
  const send = (user: string, over: Partial<NewPhoto> = {}) => sendPhoto(db, p.storage, user, { id: crypto.randomUUID(), groupId: g, caption: "the lake", takenAt: TAKEN, fileDated: false, sealed: true, image: jpeg(about), ...over });
  const seen = async (user: string) => (await listPhotos(db, user)).map((x) => x.id);
  const rows = async () => (await db.query("select 1 from memories")).length;

  it("PHOTO-1, PHOTO-4: a sealed photo reaches the others, and its sender only after a reply", async () => {
    const { id } = await send("alice");
    expect(await listPhotos(db, "bea")).toMatchObject([{ id, groupId: g, senderId: "alice", caption: "the lake", takenAt: TAKEN, fileDated: false }]);
    expect(await seen("alice")).toEqual([]);
    await expect(readPhoto(db, p.storage, "alice", id)).rejects.toThrow(NotFoundError);
    // CHAT-6: any message in the circle is a reply.
    await sendMessage(db, "bea", { id: crypto.randomUUID(), groupId: g, text: "that night!" });
    expect(await seen("alice")).toEqual([id]);
    await expect(readPhoto(db, p.storage, "alice", id)).resolves.toBeDefined();
  });

  it("CHAT-6: the sender's own message, or one in another circle, isn't a reply", async () => {
    await send("alice");
    await sendMessage(db, "alice", { id: crypto.randomUUID(), groupId: g, text: "hello?" });
    const other = (await createGroup(db, "bea", "Other")).id;
    await sendMessage(db, "bea", { id: crypto.randomUUID(), groupId: other, text: "hi" });
    expect(await seen("alice")).toEqual([]);
  });

  it("PHOTO-6: answering with a photo unseals theirs, and yours stays sealed", async () => {
    const hers = await send("alice");
    const reply = await send("bea");
    expect(await seen("alice")).toEqual(expect.arrayContaining([hers.id, reply.id]));
    expect(await seen("bea")).toEqual([hers.id]);
  });

  it("PHOTO-4: a photo sent in the chat shows for its sender at once", async () => {
    const { id } = await send("alice", { sealed: false });
    expect(await seen("alice")).toEqual([id]);
    await expect(readPhoto(db, p.storage, "alice", id)).resolves.toBeDefined();
  });

  it("PHOTO-1: outsiders, people who left and people who join later never get it", async () => {
    const { id } = await send("alice");
    await addMember(db, g, "late");
    await removeMember(db, g, "bea");
    for (const who of ["mallory", "late", "bea"]) {
      expect(await seen(who)).toEqual([]);
      await expect(readPhoto(db, p.storage, who, id)).rejects.toThrow(NotFoundError);
    }
  });

  it("PHOTO-1: a non-member can't send, nor anyone to an empty circle, and nothing is stored", async () => {
    await expect(send("mallory")).rejects.toThrow(NotFoundError);
    const alone = (await createGroup(db, "alice", "Just me")).id;
    await expect(send("alice", { groupId: alone })).rejects.toThrow(NoRecipientsError);
    await expect(send("alice", { image: new Uint8Array([1, 2, 3, 4, 5]) })).rejects.toThrow(BadPhotoError);
    expect(p.held.size).toBe(0);
    expect(await rows()).toBe(0);
  });

  it("PHOTO-2: what's stored has nothing written in it", async () => {
    await send("alice");
    expect([...p.held.values()]).toEqual([jpeg()]);
  });

  it("PHOTO-7: the same id twice, even at once, stores one photo and one image", async () => {
    const id = crypto.randomUUID();
    await Promise.all([send("alice", { id }), send("alice", { id })]);
    expect(await send("alice", { id })).toEqual({ id });
    expect(await rows()).toBe(1);
    expect(p.held.size).toBe(1);
  });

  it("PHOTO-7: someone else's id is refused and its photo untouched", async () => {
    const { id } = await send("alice");
    await expect(send("bea", { id })).rejects.toThrow(NotFoundError);
    expect(await listPhotos(db, "bea")).toMatchObject([{ id, senderId: "alice" }]);
    expect(p.held.size).toBe(1);
  });

  it("PHOTO-7: a row that can't be stored leaves no image behind", async () => {
    await expect(send("alice", { caption: "x".repeat(501) })).rejects.toThrow();
    expect(p.held.size).toBe(0);
  });

  it("PHOTO-7: 60 a day, then no more until tomorrow", async () => {
    const add = (n: number) =>
      db.query(
        `insert into memories (group_id, sender_id, photo_key, expires_at) select $1::uuid, 'alice', 'k' || n, now() + interval '60 days' from generate_series(1, $2::int) n`,
        [g, n],
      );
    await add(PHOTOS_PER_DAY - 1);
    await send("alice");
    await expect(send("alice")).rejects.toThrow(RateLimitedError);
    await expect(send("bea")).resolves.toBeDefined();
    await db.query("update memories set created_at = now() - interval '25 hours'");
    await expect(send("alice")).resolves.toBeDefined();
  });

  it("PHOTO-5: the newest 30 of a circle", async () => {
    await db.query(
      `with m as (insert into memories (group_id, sender_id, caption, photo_key, expires_at, created_at)
         select $1::uuid, 'alice', 'c' || n, 'k' || n, now() + interval '60 days', now() - make_interval(mins => n) from generate_series(1, 31) n returning id)
       insert into memory_recipients select id, 'bea' from m`,
      [g],
    );
    const captions = (await listPhotos(db, "bea")).map((x) => x.caption);
    expect(captions).toHaveLength(30);
    expect(captions.at(-1)).toBe("c1");
    expect(captions).not.toContain("c31");
  });

  it("PHOTO-8: deleted and expired photos are hidden at once, then really deleted; others stay", async () => {
    const gone = await send("alice");
    const old = await send("alice");
    const kept = await send("alice");
    await deleteMemory(db, "alice", gone.id);
    await db.query("update memories set expires_at = now() - interval '1 minute' where id = $1::uuid", [old.id]);
    expect(await seen("bea")).toEqual([kept.id]);
    expect(p.held.size).toBe(3);
    expect(await purgePhotos(db, p.storage)).toBe(2);
    expect(p.held.size).toBe(1);
    expect(await rows()).toBe(1);
    await expect(readPhoto(db, p.storage, "bea", kept.id)).resolves.toBeDefined();
  });

  it("PHOTO-8: if the storage fails, the row stays so the next cleanup finishes it", async () => {
    const { id } = await send("alice");
    await deleteMemory(db, "alice", id);
    const down = { ...p.storage, remove: async () => Promise.reject(new Error("down")) };
    await expect(purgePhotos(db, down)).rejects.toThrow("down");
    expect(await rows()).toBe(1);
    expect(await purgePhotos(db, p.storage)).toBe(1);
  });
});
