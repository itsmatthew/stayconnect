import { isUuid, type Db } from "./db";
import { NotFoundError, RateLimitedError } from "./errors";
import { requireMember } from "./groups";
import { getMemory, RETENTION_DAYS } from "./memories";
import { stripJpeg, type PhotoStorage } from "./photos";

// docs/specs/reactions-backend.md. A reaction is seen by whoever may see what it's on, asked of that message or photo itself.

/** Small squares: the app sends about 50 KB. */
export const MAX_REACTION_BYTES = 512 * 1024;
/** RX-5. */
export const REACTIONS_PER_DAY = 200;
/** RX-6: how many a circle can hold. */
export const CLASSICS_PER_GROUP = 40;

/** What it's on: a chat message or a photo. */
export interface Target {
  kind: "message" | "photo";
  id: string;
}

/** RX-1: throws unless the caller may see it, in this circle. */
async function requireTarget(db: Db, userId: string, groupId: string, on: Target): Promise<void> {
  if (!isUuid(on.id)) throw new NotFoundError();
  if (on.kind === "photo") {
    if ((await getMemory(db, userId, on.id)).groupId !== groupId) throw new NotFoundError();
    return;
  }
  const rows = await db.query(
    `select 1 from messages m join group_members me on me.group_id = m.group_id and me.user_id = $2
     where m.id = $1::uuid and m.group_id = $3::uuid and m.created_at >= me.joined_at`,
    [on.id, userId, groupId],
  );
  if (rows.length === 0) throw new NotFoundError();
}

export type NewReaction = { groupId: string; on: Target } & ({ classicId: string } | { image: Uint8Array; /** Taken this moment, by the two-second camera. */ caught: boolean });

/** RX-1 to RX-5. Reacting again replaces the caller's last one. On a photo it's also a reply, which unseals it (BE-8). */
export async function react(db: Db, photos: PhotoStorage, userId: string, input: NewReaction): Promise<{ id: string }> {
  await requireMember(db, userId, input.groupId);
  await requireTarget(db, userId, input.groupId, input.on);
  const [{ today }] = await db.query<{ today: number }>("select count(*)::int as today from reactions where user_id = $1 and created_at > now() - interval '1 day'", [userId]);
  if (today >= REACTIONS_PER_DAY) throw new RateLimitedError();

  const classicId = "classicId" in input ? input.classicId : null;
  if (classicId !== null && !isUuid(classicId)) throw new NotFoundError();
  let key: string | null = null;
  if ("image" in input) {
    const image = stripJpeg(input.image);
    key = `reactions/${crypto.randomUUID()}.jpg`;
    await photos.put(key, image);
  }
  let made: { id: string; old_key: string | null }[] = [];
  try {
    // One statement: the reaction, and the reply it is when it's on a photo.
    made = await db.query<{ id: string; old_key: string | null }>(
      `with old as (
         select photo_key from reactions where user_id = $2 and target_id = coalesce($3::uuid, $4::uuid)
       ), r as (
         insert into reactions (group_id, user_id, message_id, memory_id, classic_id, photo_key, caught, expires_at)
         select $1::uuid, $2, $3::uuid, $4::uuid, $5::uuid, $6, $7::boolean, now() + make_interval(days => $8)
         where exists (select 1 from group_members where group_id = $1::uuid and user_id = $2)
           and ($5::uuid is null or exists (select 1 from classics where id = $5::uuid and group_id = $1::uuid))
         on conflict (user_id, target_id) do update
           set id = gen_random_uuid(), classic_id = excluded.classic_id, photo_key = excluded.photo_key, caught = excluded.caught, created_at = now(), expires_at = excluded.expires_at
         returning id, memory_id
       ), answered as (
         insert into memory_replies (memory_id, user_id)
         select r.memory_id, $2 from r join memory_recipients mr on mr.memory_id = r.memory_id and mr.user_id = $2
         on conflict do nothing
       )
       select r.id, (select photo_key from old) as old_key from r`,
      [input.groupId, userId, input.on.kind === "message" ? input.on.id : null, input.on.kind === "photo" ? input.on.id : null, classicId, key, "caught" in input && input.caught, RETENTION_DAYS],
    );
  } finally {
    // Nothing points at the image, so it doesn't stay.
    if (made.length === 0 && key) await photos.remove([key]).catch(() => {});
  }
  if (made.length === 0) throw new NotFoundError();
  // The new one is already in place, so failing to tidy up the old one doesn't fail it.
  if (made[0].old_key) await photos.remove([made[0].old_key]).catch((e) => console.error(`reaction cleanup: ${e instanceof Error ? e.name : "error"}`));
  return { id: made[0].id };
}

/** RX-4: only your own. The image goes first, so a failure can be tried again and never leaves it behind. */
export async function takeBack(db: Db, photos: PhotoStorage, userId: string, id: string): Promise<void> {
  if (!isUuid(id)) throw new NotFoundError();
  const rows = await db.query<{ photo_key: string | null }>("select photo_key from reactions where id = $1::uuid and user_id = $2", [id, userId]);
  if (rows.length === 0) throw new NotFoundError();
  if (rows[0].photo_key) await photos.remove([rows[0].photo_key]);
  await db.query("delete from reactions where id = $1::uuid and user_id = $2", [id, userId]);
}

export interface Reaction {
  id: string;
  groupId: string;
  userId: string;
  targetId: string;
  classicId: string | null;
  caught: boolean;
  createdAt: Date;
}

/** RX-3: on exactly these messages and photos, which the caller must already have been shown to be allowed to see. Oldest first. */
export async function reactionsOn(db: Db, targetIds: readonly string[]): Promise<Reaction[]> {
  if (targetIds.length === 0) return [];
  const rows = await db.query<{ id: string; group_id: string; user_id: string; target_id: string; classic_id: string | null; caught: boolean; created_at: Date | string }>(
    "select id, group_id, user_id, target_id, classic_id, caught, created_at from reactions where (message_id = any($1::uuid[]) or memory_id = any($1::uuid[])) and expires_at > now() order by created_at, id",
    [targetIds],
  );
  return rows.map((r) => ({ id: r.id, groupId: r.group_id, userId: r.user_id, targetId: r.target_id, classicId: r.classic_id, caught: r.caught, createdAt: new Date(r.created_at) }));
}

/** RX-3: the image of a reaction that has its own; a classic's comes from `readClassic`. */
export async function readReaction(db: Db, photos: PhotoStorage, userId: string, id: string): Promise<ReadableStream<Uint8Array>> {
  if (!isUuid(id)) throw new NotFoundError();
  const [r] = await db.query<{ group_id: string; message_id: string | null; memory_id: string | null; photo_key: string | null }>(
    "select group_id, message_id, memory_id, photo_key from reactions where id = $1::uuid and expires_at > now()",
    [id],
  );
  if (!r?.photo_key) throw new NotFoundError();
  await requireTarget(db, userId, r.group_id, r.message_id ? { kind: "message", id: r.message_id } : { kind: "photo", id: r.memory_id! });
  return found(await photos.get(r.photo_key));
}

const found = (image: ReadableStream<Uint8Array> | null) => {
  if (!image) throw new NotFoundError();
  return image;
};

/** RX-6: a photo anyone in the circle can react with. */
export async function addClassic(db: Db, photos: PhotoStorage, userId: string, groupId: string, bytes: Uint8Array): Promise<{ id: string }> {
  await requireMember(db, userId, groupId);
  const image = stripJpeg(bytes);
  const key = `classics/${crypto.randomUUID()}.jpg`;
  await photos.put(key, image);
  let rows: { id: string }[] = [];
  try {
    rows = await db.query<{ id: string }>(
      `insert into classics (group_id, added_by, photo_key)
       select $1::uuid, $2, $3
       where exists (select 1 from group_members where group_id = $1::uuid and user_id = $2)
         and (select count(*) from classics where group_id = $1::uuid) < $4
       returning id`,
      [groupId, userId, key, CLASSICS_PER_GROUP],
    );
  } finally {
    if (rows.length === 0) await photos.remove([key]).catch(() => {});
  }
  if (rows.length === 0) throw new RateLimitedError();
  return rows[0];
}

/** RX-7: anyone in the circle, since the photo may be of them. Reactions made with it go too. */
export async function removeClassic(db: Db, photos: PhotoStorage, userId: string, id: string): Promise<void> {
  if (!isUuid(id)) throw new NotFoundError();
  const rows = await db.query<{ photo_key: string }>(
    "select c.photo_key from classics c join group_members me on me.group_id = c.group_id and me.user_id = $2 where c.id = $1::uuid",
    [id, userId],
  );
  if (rows.length === 0) throw new NotFoundError();
  await photos.remove([rows[0].photo_key]);
  await db.query("delete from classics where id = $1::uuid", [id]);
}

/** RX-6: every circle the caller is in, oldest first. */
export async function listClassics(db: Db, userId: string): Promise<{ id: string; groupId: string }[]> {
  const rows = await db.query<{ id: string; group_id: string }>(
    "select c.id, c.group_id from classics c join group_members me on me.group_id = c.group_id and me.user_id = $1 order by c.created_at, c.id",
    [userId],
  );
  return rows.map((r) => ({ id: r.id, groupId: r.group_id }));
}

export async function readClassic(db: Db, photos: PhotoStorage, userId: string, id: string): Promise<ReadableStream<Uint8Array>> {
  if (!isUuid(id)) throw new NotFoundError();
  const [c] = await db.query<{ photo_key: string }>("select c.photo_key from classics c join group_members me on me.group_id = c.group_id and me.user_id = $2 where c.id = $1::uuid", [id, userId]);
  if (!c) throw new NotFoundError();
  return found(await photos.get(c.photo_key));
}
