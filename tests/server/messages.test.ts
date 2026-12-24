import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../../src/server/db";
import { NotFoundError } from "../../src/server/errors";
import { createGroup, listGroups, updateGroup } from "../../src/server/groups";
import { listMessages, sendMessage } from "../../src/server/messages";
import { updateDisplayName } from "../../src/server/profiles";
import { addMember, newTestDb, removeMember } from "./helpers";

let db: Db;
let g: string;
beforeEach(async () => {
  ({ db } = await newTestDb());
  g = (await createGroup(db, "alice", "Sorority", { colorId: "teal", logo: "badge" })).id;
  await addMember(db, g, "bea");
});
const uid = () => crypto.randomUUID();
const texts = async (user: string) => (await listMessages(db, user)).map((m) => m.text);
const stored = async () => Number((await db.query<{ n: string }>("select count(*) n from messages"))[0].n);

describe("circle chat (docs/specs/group-chat-backend.md)", () => {
  it("CHAT-1, CHAT-4: a member's message reaches everyone in the circle, oldest first", async () => {
    await sendMessage(db, "alice", { id: uid(), groupId: g, text: "  hi  " });
    await sendMessage(db, "bea", { id: uid(), groupId: g, text: "hey!" });
    await db.query("update messages set created_at = created_at + interval '1 second' where text = 'hey!'");
    expect(await texts("alice")).toEqual(["hi", "hey!"]);
    expect(await texts("bea")).toEqual(["hi", "hey!"]);
    expect((await listMessages(db, "bea"))[0]).toMatchObject({ groupId: g, senderId: "alice" });
  });

  it("CHAT-1: a non-member, an unknown circle and a malformed id are all not found, and store nothing", async () => {
    await expect(sendMessage(db, "mallory", { id: uid(), groupId: g, text: "x" })).rejects.toThrow(NotFoundError);
    await expect(sendMessage(db, "alice", { id: uid(), groupId: uid(), text: "x" })).rejects.toThrow(NotFoundError);
    await expect(sendMessage(db, "alice", { id: uid(), groupId: "nope", text: "x" })).rejects.toThrow(NotFoundError);
    expect(await stored()).toBe(0);
  });

  it("CHAT-2: the database refuses blank and over-long text", async () => {
    await expect(sendMessage(db, "alice", { id: uid(), groupId: g, text: "  \n " })).rejects.toThrow();
    await expect(sendMessage(db, "alice", { id: uid(), groupId: g, text: "x".repeat(2001) })).rejects.toThrow();
    expect(await stored()).toBe(0);
  });

  it("CHAT-3: sending the same id again stores it once", async () => {
    const id = uid();
    const first = await sendMessage(db, "alice", { id, groupId: g, text: "hi" });
    expect(await sendMessage(db, "alice", { id, groupId: g, text: "hi" })).toEqual(first);
    expect(await stored()).toBe(1);
  });

  it("CHAT-3: someone else's id, or one from another circle, is not found and changes nothing", async () => {
    const id = uid();
    await sendMessage(db, "alice", { id, groupId: g, text: "hi" });
    const other = (await createGroup(db, "alice", "Other")).id;
    await expect(sendMessage(db, "bea", { id, groupId: g, text: "mine now" })).rejects.toThrow(NotFoundError);
    await expect(sendMessage(db, "alice", { id, groupId: other, text: "moved" })).rejects.toThrow(NotFoundError);
    expect(await texts("alice")).toEqual(["hi"]);
  });

  it("CHAT-4: outsiders see nothing, and leaving ends access at once", async () => {
    await sendMessage(db, "alice", { id: uid(), groupId: g, text: "hi" });
    expect(await texts("mallory")).toEqual([]);
    await removeMember(db, g, "bea");
    expect(await texts("bea")).toEqual([]);
  });

  it("CHAT-4: someone new sees nothing from before they joined", async () => {
    await sendMessage(db, "alice", { id: uid(), groupId: g, text: "before" });
    await db.query("update messages set created_at = created_at - interval '1 hour'");
    await addMember(db, g, "cleo");
    await sendMessage(db, "alice", { id: uid(), groupId: g, text: "welcome!" });
    expect(await texts("cleo")).toEqual(["welcome!"]);
  });

  it("CHAT-5: the newest 100 of each circle", async () => {
    const other = (await createGroup(db, "alice", "Other")).id;
    await db.query(
      `insert into messages (id, group_id, sender_id, text, created_at)
       select gen_random_uuid(), $1::uuid, 'alice', 'm' || n, now() + make_interval(secs => n) from generate_series(1, 101) n`,
      [g],
    );
    await sendMessage(db, "alice", { id: uid(), groupId: other, text: "quiet circle" });
    const all = await texts("alice");
    expect(all).toHaveLength(101);
    expect(all).toContain("quiet circle");
    expect(all).toContain("m101");
    expect(all).not.toContain("m1");
  });
});

describe("a circle's look and members (BE-17, BE-18)", () => {
  it("BE-17: lists the look and everyone in it, named", async () => {
    await updateDisplayName(db, "alice", "Alice");
    const [group] = await listGroups(db, "bea");
    expect(group).toMatchObject({ name: "Sorority", role: "member", colorId: "teal", logo: "badge" });
    expect(group.members).toEqual([
      { id: "alice", displayName: "Alice" },
      { id: "bea", displayName: "Someone" },
    ]);
    expect(group.joinedAt).toBeInstanceOf(Date);
  });

  it("BE-18: any member changes what they name and nothing else", async () => {
    await updateGroup(db, "bea", g, { name: " Sisters " });
    expect((await listGroups(db, "alice"))[0]).toMatchObject({ name: "Sisters", colorId: "teal", logo: "badge" });
    await updateGroup(db, "alice", g, { colorId: "red" });
    expect((await listGroups(db, "alice"))[0]).toMatchObject({ name: "Sisters", colorId: "red", logo: "badge" });
  });

  it("BE-18: an outsider can't, and nothing changes", async () => {
    await expect(updateGroup(db, "mallory", g, { name: "Hacked" })).rejects.toThrow(NotFoundError);
    await expect(updateGroup(db, "alice", "nope", { name: "x" })).rejects.toThrow(NotFoundError);
    expect((await listGroups(db, "alice"))[0].name).toBe("Sorority");
  });
});
