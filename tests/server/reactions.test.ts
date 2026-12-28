import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../src/server/db";
import { NotFoundError, RateLimitedError } from "../../src/server/errors";
import { createGroup } from "../../src/server/groups";
import { sendMessage } from "../../src/server/messages";
import { BadPhotoError, listPhotos, purgePhotos, sendPhoto } from "../../src/server/photos";
import { addClassic, CLASSICS_PER_GROUP, listClassics, react, reactionsOn, REACTIONS_PER_DAY, readClassic, readReaction, removeClassic, takeBack, type Target } from "../../src/server/reactions";
import { addMember, newTestDb, removeMember } from "./helpers";
import { about, jpeg, memoryPhotos } from "./photo-helpers";

describe("reactions (docs/specs/reactions-backend.md)", () => {
  let db: Db;
  let g: string;
  let p: ReturnType<typeof memoryPhotos>;
  let on: Target;
  beforeEach(async () => {
    ({ db } = await newTestDb());
    p = memoryPhotos();
    g = (await createGroup(db, "alice", "Red Robin")).id;
    await addMember(db, g, "bea");
    on = { kind: "message", id: (await sendMessage(db, "alice", { id: crypto.randomUUID(), groupId: g, text: "not it" })).id };
  });
  const face = (user: string, target = on, groupId = g) => react(db, p.storage, user, { groupId, on: target, image: jpeg(about), caught: true });
  const photo = async (sealed = true) => ({ kind: "photo" as const, id: (await sendPhoto(db, p.storage, "alice", { id: crypto.randomUUID(), groupId: g, caption: "", takenAt: new Date(), fileDated: false, sealed, image: jpeg() })).id });
  const bytes = async (s: Promise<ReadableStream<Uint8Array>>) => new Uint8Array(await new Response(await s).arrayBuffer());

  it("RX-1, RX-3: a face on a message, stripped, seen by everyone who sees the message", async () => {
    const { id } = await face("bea");
    expect(await reactionsOn(db, [on.id])).toMatchObject([{ id, userId: "bea", targetId: on.id, classicId: null, caught: true }]);
    expect(await bytes(readReaction(db, p.storage, "alice", id))).toEqual(jpeg());
    await expect(readReaction(db, p.storage, "mallory", id)).rejects.toThrow(NotFoundError);
    // Joined after the message was sent (CHAT-4).
    await addMember(db, g, "late");
    await expect(readReaction(db, p.storage, "late", id)).rejects.toThrow(NotFoundError);
    await removeMember(db, g, "alice");
    await expect(readReaction(db, p.storage, "alice", id)).rejects.toThrow(NotFoundError);
  });

  it("RX-1: not on what you can't see, and nothing is stored", async () => {
    await expect(face("mallory")).rejects.toThrow(NotFoundError);
    await addMember(db, g, "late");
    await expect(face("late")).rejects.toThrow(NotFoundError);
    const other = (await createGroup(db, "bea", "Other")).id;
    await expect(face("bea", on, other)).rejects.toThrow(NotFoundError);
    await expect(face("bea", { kind: "message", id: "nope" })).rejects.toThrow(NotFoundError);
    // Hers, still hidden from her.
    await expect(face("alice", await photo())).rejects.toThrow(NotFoundError);
    await expect(react(db, p.storage, "bea", { groupId: g, on, image: new Uint8Array([1, 2, 3, 4]), caught: false })).rejects.toThrow(BadPhotoError);
    expect([...p.held.keys()].filter((k) => k.startsWith("reactions/"))).toEqual([]);
  });

  it("RX-2: reacting to a photo is a reply: whoever sent it sees both", async () => {
    const target = await photo();
    expect(await listPhotos(db, "alice")).toEqual([]);
    const { id } = await face("bea", target);
    expect((await listPhotos(db, "alice")).map((x) => x.id)).toEqual([target.id]);
    expect(await bytes(readReaction(db, p.storage, "alice", id))).toEqual(jpeg());
  });

  it("RX-4: one each: a new one replaces the old, image and all; only you can take yours back", async () => {
    const first = await face("bea");
    const second = await face("bea");
    expect(await reactionsOn(db, [on.id])).toMatchObject([{ id: second.id }]);
    await expect(readReaction(db, p.storage, "alice", first.id)).rejects.toThrow(NotFoundError);
    expect(p.held.size).toBe(1);
    await expect(takeBack(db, p.storage, "alice", second.id)).rejects.toThrow(NotFoundError);
    await takeBack(db, p.storage, "bea", second.id);
    expect(await reactionsOn(db, [on.id])).toEqual([]);
    expect(p.held.size).toBe(0);
  });

  it("RX-5: a daily limit", async () => {
    await db.query("insert into messages (id, group_id, sender_id, text) select gen_random_uuid(), $1::uuid, 'alice', 'x' from generate_series(1, $2)", [g, REACTIONS_PER_DAY]);
    await db.query("insert into reactions (group_id, user_id, message_id, photo_key, expires_at) select group_id, 'bea', id, 'k', now() + interval '1 day' from messages where text = 'x'");
    await expect(face("bea")).rejects.toThrow(RateLimitedError);
  });

  it("RX-6: a classic is the circle's: anyone in it can use it, nobody else can see it", async () => {
    const { id } = await addClassic(db, p.storage, "alice", g, jpeg(about));
    expect(await listClassics(db, "bea")).toEqual([{ id, groupId: g }]);
    expect(await listClassics(db, "mallory")).toEqual([]);
    expect(await bytes(readClassic(db, p.storage, "bea", id))).toEqual(jpeg());
    await expect(readClassic(db, p.storage, "mallory", id)).rejects.toThrow(NotFoundError);
    await expect(addClassic(db, p.storage, "mallory", g, jpeg())).rejects.toThrow(NotFoundError);
    await react(db, p.storage, "bea", { groupId: g, on, classicId: id });
    expect(await reactionsOn(db, [on.id])).toMatchObject([{ userId: "bea", classicId: id, caught: false }]);
    // Another circle's classic can't be used, even by someone in both.
    const other = (await createGroup(db, "bea", "Other")).id;
    const theirs = await addClassic(db, p.storage, "bea", other, jpeg());
    await expect(react(db, p.storage, "bea", { groupId: g, on, classicId: theirs.id })).rejects.toThrow(NotFoundError);
  });

  it("RX-6: a circle holds only so many", async () => {
    await db.query("insert into classics (group_id, added_by, photo_key) select $1::uuid, 'alice', 'k' from generate_series(1, $2)", [g, CLASSICS_PER_GROUP]);
    await expect(addClassic(db, p.storage, "bea", g, jpeg())).rejects.toThrow(RateLimitedError);
    expect(p.held.size).toBe(0);
  });

  it("RX-7: anyone in the circle can take a classic out, with the reactions made with it", async () => {
    const { id } = await addClassic(db, p.storage, "alice", g, jpeg());
    await react(db, p.storage, "alice", { groupId: g, on, classicId: id });
    await expect(removeClassic(db, p.storage, "mallory", id)).rejects.toThrow(NotFoundError);
    await removeClassic(db, p.storage, "bea", id);
    expect(await listClassics(db, "alice")).toEqual([]);
    expect(await reactionsOn(db, [on.id])).toEqual([]);
    expect(p.held.size).toBe(0);
  });

  it("RX-8: after 60 days it's hidden, then really deleted; a deleted photo takes its reactions with it", async () => {
    const old = await face("bea");
    const target = await photo();
    await face("bea", target);
    await db.query("update reactions set expires_at = now() where id = $1::uuid", [old.id]);
    expect(await reactionsOn(db, [on.id])).toEqual([]);
    await expect(readReaction(db, p.storage, "alice", old.id)).rejects.toThrow(NotFoundError);
    await db.query("update memories set expires_at = now()");
    await purgePhotos(db, p.storage);
    expect(p.held.size).toBe(0);
    expect(await db.query("select 1 from reactions")).toEqual([]);
  });
});
