import type { Db } from "./db";
import { NotFoundError } from "./errors";
import { requireMember } from "./groups";

// docs/specs/group-chat-backend.md. Every read starts from the caller's own membership row, so leaving ends access at once.

export const MAX_MESSAGE_CHARACTERS = 2000;
/** CHAT-5: how far back a read goes, per circle. */
export const MESSAGES_PER_GROUP = 100;

export interface Message {
  id: string;
  groupId: string;
  senderId: string;
  text: string;
  createdAt: Date;
}
interface MessageRow {
  id: string;
  group_id: string;
  sender_id: string;
  text: string;
  created_at: Date | string;
}
const toMessage = (r: MessageRow): Message => ({ id: r.id, groupId: r.group_id, senderId: r.sender_id, text: r.text, createdAt: new Date(r.created_at) });

// TODO(re-evaluate when circles are open to people beyond the friends test): limit how many messages one person can send a minute.
/** CHAT-1 to CHAT-3, and CHAT-6: a message answers every photo its sender received in that circle, which unseals them. An id already used by anyone else, or in another circle, is NotFoundError and changes nothing. */
export async function sendMessage(db: Db, userId: string, input: { id: string; groupId: string; text: string }): Promise<Message> {
  await requireMember(db, userId, input.groupId);
  await db.query(
    `with ins as (
       insert into messages (id, group_id, sender_id, text)
       select $1::uuid, group_id, user_id, $4 from group_members where group_id = $2::uuid and user_id = $3
       on conflict (id) do nothing
       returning id
     )
     insert into memory_replies (memory_id, user_id)
     select mr.memory_id, $3 from ins, memory_recipients mr join memories m on m.id = mr.memory_id
     where mr.user_id = $3 and m.group_id = $2::uuid and m.deleted_at is null and m.expires_at > now()
     on conflict do nothing`,
    [input.id, input.groupId, userId, input.text.trim()],
  );
  const rows = await db.query<MessageRow>(
    "select id, group_id, sender_id, text, created_at from messages where id = $1::uuid and group_id = $2::uuid and sender_id = $3",
    [input.id, input.groupId, userId],
  );
  if (rows.length === 0) throw new NotFoundError();
  return toMessage(rows[0]);
}

/** CHAT-4, CHAT-5: every circle the caller is in, from when they joined, oldest first. */
export async function listMessages(db: Db, userId: string): Promise<Message[]> {
  const rows = await db.query<MessageRow>(
    `select m.id, m.group_id, m.sender_id, m.text, m.created_at
     from group_members me
     cross join lateral (
       select * from messages
       where group_id = me.group_id and created_at >= me.joined_at
       order by created_at desc, id desc
       limit $2
     ) m
     where me.user_id = $1
     order by m.created_at, m.id`,
    [userId, MESSAGES_PER_GROUP],
  );
  return rows.map(toMessage);
}
