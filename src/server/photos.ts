import { isUuid, type Db } from "./db";
import { NoRecipientsError, NotFoundError, RateLimitedError } from "./errors";
import { requireMember } from "./groups";
import { getMemory, RETENTION_DAYS } from "./memories";

// docs/specs/circle-photos-backend.md. Images are in private storage and only ever leave through `readPhoto`, which asks
// the same question as reading the memory itself.

/** Private storage for images. Keys are ours and never leave the server. */
export interface PhotoStorage {
  put(key: string, image: Uint8Array<ArrayBuffer>): Promise<void>;
  /** Null when there's nothing there. */
  get(key: string): Promise<ReadableStream<Uint8Array> | null>;
  remove(keys: string[]): Promise<void>;
}

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
/** PHOTO-7. Storage stops for everyone when it's full, so one person can't fill it. */
export const PHOTOS_PER_DAY = 60;
/** PHOTO-5: how many a read returns, per circle. */
export const PHOTOS_PER_GROUP = 30;

/** Not a JPEG we can read. */
export class BadPhotoError extends Error {
  constructor() {
    super("Not a readable JPEG");
    this.name = "BadPhotoError";
  }
}

/**
 * PHOTO-2: the same picture without anything written about it (place, camera, time, comments, thumbnails).
 * Keeps only what's needed to draw it: APP0 (JFIF), APP2 (color profile) and APP14 (color transform). The app removes these
 * too; this makes it true whatever sent the photo.
 */
export function stripJpeg(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new BadPhotoError();
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  for (;;) {
    if (i + 4 > bytes.length || bytes[i] !== 0xff) throw new BadPhotoError();
    const marker = bytes[i + 1];
    // Fill bytes before a marker.
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    const end = i + 2 + length;
    if (length < 2 || end > bytes.length) throw new BadPhotoError();
    const isApp = marker >= 0xe0 && marker <= 0xef;
    const drops = marker === 0xfe || (isApp && marker !== 0xe0 && marker !== 0xe2 && marker !== 0xee);
    if (!drops) kept.push(bytes.subarray(i, end));
    i = end;
    // The picture itself follows, up to its end marker; anything after that isn't the picture.
    if (marker === 0xda) {
      const stop = endOfImage(bytes, i);
      kept.push(bytes.subarray(i, stop));
      break;
    }
  }
  const out = new Uint8Array(kept.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of kept) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Just past the end marker. In picture data 0xFF is always followed by 0x00 or a restart marker, so a real 0xFFD9 ends it. */
function endOfImage(bytes: Uint8Array, from: number): number {
  for (let i = from; i + 1 < bytes.length; i++) if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) return i + 2;
  throw new BadPhotoError();
}

export interface NewPhoto {
  /** Made on the sender's device, so sending it again stores it once. */
  id: string;
  groupId: string;
  caption: string;
  takenAt: Date;
  /** `takenAt` is the file's date, not the camera's. */
  fileDated: boolean;
  /** Hidden from its sender until someone replies (BE-8). Photos sent in the chat aren't. */
  sealed: boolean;
  image: Uint8Array;
}

/** PHOTO-1 to PHOTO-4, PHOTO-6, PHOTO-7. */
export async function sendPhoto(db: Db, photos: PhotoStorage, userId: string, input: NewPhoto): Promise<{ id: string }> {
  await requireMember(db, userId, input.groupId);
  if (!isUuid(input.id)) throw new NotFoundError();
  if (await alreadySent(db, userId, input)) return { id: input.id };
  const [{ others, today }] = await db.query<{ others: boolean; today: number }>(
    `select exists (select 1 from group_members where group_id = $1::uuid and user_id <> $2) as others,
            (select count(*)::int from memories where sender_id = $2 and photo_key is not null and created_at > now() - interval '1 day') as today`,
    [input.groupId, userId],
  );
  if (!others) throw new NoRecipientsError();
  if (today >= PHOTOS_PER_DAY) throw new RateLimitedError();

  const image = stripJpeg(input.image);
  const key = `memories/${crypto.randomUUID()}.jpg`;
  await photos.put(key, image);
  let stored = false;
  try {
    // One statement: the photo, who gets it, and what it answers (PHOTO-6), or none of them.
    const rows = await db.query<{ id: string }>(
      `with m as (
         insert into memories (id, group_id, sender_id, caption, photo_key, taken_at, file_dated, sealed, expires_at)
         select $1::uuid, $2::uuid, $3, $4, $5, $6::timestamptz, $7::boolean, $8::boolean, now() + make_interval(days => $9)
         where exists (select 1 from group_members where group_id = $2::uuid and user_id = $3)
           and exists (select 1 from group_members where group_id = $2::uuid and user_id <> $3)
         on conflict (id) do nothing
         returning id
       ), r as (
         insert into memory_recipients (memory_id, user_id)
         select m.id, gm.user_id from m, group_members gm where gm.group_id = $2::uuid and gm.user_id <> $3
       ), answered as (
         insert into memory_replies (memory_id, user_id)
         select mr.memory_id, $3 from m, memory_recipients mr join memories x on x.id = mr.memory_id
         where mr.user_id = $3 and x.group_id = $2::uuid and x.deleted_at is null and x.expires_at > now()
         on conflict do nothing
       )
       select id from m`,
      [input.id, input.groupId, userId, input.caption, key, input.takenAt.toISOString(), input.fileDated, input.sealed, RETENTION_DAYS],
    );
    stored = rows.length > 0;
  } finally {
    // Nothing points at the image, so it doesn't stay.
    if (!stored) await photos.remove([key]).catch(() => {});
  }
  // The same photo arriving twice at once: the other one was stored.
  if (!stored && !(await alreadySent(db, userId, input))) throw new NotFoundError();
  return { id: input.id };
}

async function alreadySent(db: Db, userId: string, { id, groupId }: { id: string; groupId: string }): Promise<boolean> {
  const rows = await db.query("select 1 from memories where id = $1::uuid and group_id = $2::uuid and sender_id = $3", [id, groupId, userId]);
  return rows.length > 0;
}

export interface CirclePhoto {
  id: string;
  groupId: string;
  senderId: string;
  caption: string;
  takenAt: Date;
  fileDated: boolean;
  createdAt: Date;
}

/** PHOTO-5: what the caller received, and what they sent once they may see it, newest 30 a circle, oldest first. */
export async function listPhotos(db: Db, userId: string): Promise<CirclePhoto[]> {
  const rows = await db.query<{ id: string; group_id: string; sender_id: string; caption: string; taken_at: Date | string; file_dated: boolean; created_at: Date | string }>(
    `select p.* from group_members me
     cross join lateral (
       select m.id, m.group_id, m.sender_id, m.caption, coalesce(m.taken_at, m.created_at) as taken_at, m.file_dated, m.created_at
       from memories m
       where m.group_id = me.group_id and m.photo_key is not null and m.deleted_at is null and m.expires_at > now()
         and (exists (select 1 from memory_recipients mr where mr.memory_id = m.id and mr.user_id = $1)
              or (m.sender_id = $1 and (not m.sealed or exists (
                    select 1 from memory_replies r join group_members rm on rm.group_id = m.group_id and rm.user_id = r.user_id where r.memory_id = m.id))))
       order by m.created_at desc, m.id
       limit $2
     ) p
     where me.user_id = $1
     order by p.created_at, p.id`,
    [userId, PHOTOS_PER_GROUP],
  );
  return rows.map((r) => ({ id: r.id, groupId: r.group_id, senderId: r.sender_id, caption: r.caption, takenAt: new Date(r.taken_at), fileDated: r.file_dated, createdAt: new Date(r.created_at) }));
}

/** PHOTO-5: the image, for whoever may see the memory (BE-9). */
export async function readPhoto(db: Db, photos: PhotoStorage, userId: string, memoryId: string): Promise<ReadableStream<Uint8Array>> {
  const { photoKey } = await getMemory(db, userId, memoryId);
  const image = photoKey === null ? null : await photos.get(photoKey);
  if (!image) throw new NotFoundError();
  return image;
}

/**
 * PHOTO-8: really deletes photos past their 60 days, or deleted by their sender: the image first, then the row, so a
 * failure in between is finished next time. A few at a time, since it runs after someone's send.
 * TODO(re-evaluate when circles open beyond the friends test): run it daily on a schedule, so it doesn't wait for a send.
 */
export async function purgePhotos(db: Db, photos: PhotoStorage): Promise<number> {
  const dead = await db.query<{ id: string; photo_key: string | null }>("select id, photo_key from memories where deleted_at is not null or expires_at <= now() limit 20");
  const ids = dead.map((d) => d.id);
  // Reactions go with their photo, and by themselves after 60 days (RX-8).
  const reactions = await db.query<{ id: string; photo_key: string | null }>(
    `(select id, photo_key from reactions where memory_id = any($1::uuid[]))
     union
     (select id, photo_key from reactions where expires_at <= now() limit 50)`,
    [ids],
  );
  const keys = [...dead, ...reactions].flatMap((d) => (d.photo_key ? [d.photo_key] : []));
  if (keys.length) await photos.remove(keys);
  if (reactions.length) await db.query("delete from reactions where id = any($1::uuid[])", [reactions.map((r) => r.id)]);
  if (ids.length) await db.query("delete from memories where id = any($1::uuid[])", [ids]);
  return dead.length;
}
