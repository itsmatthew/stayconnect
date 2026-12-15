// Who comes up to reach out to, and the memories you two share (docs/specs/nudges.md, NUDGE-9, NUDGE-10).
// Plain TypeScript. Who comes up is chance, tipped a little by time since you last talked: a nudge never means anything about anyone.

import type { ArtKind } from "@/components/home/types";
import { conversationId, visibleMessages, type ChatState } from "../messages/conversations";
import { seededRandom } from "../seeded";

const DAY = 86_400_000;
/** Talked within this long: not suggested. */
const RECENT = 7 * DAY;
/** Days since you talked that reach the most a chance can be tipped. */
const TIP_DAYS = 60;

/** The last time in your 1:1 chat with them, either way, sealed memories you sent included. */
function lastTalk(chat: ChatState, friendId: string): number | undefined {
  const id = conversationId("friend", friendId);
  const all = [...visibleMessages(chat, id).map((m) => m.at), ...chat.sealed.filter((m) => m.conversationId === id).map((m) => m.sentAt)];
  return all.length ? Math.max(...all) : undefined;
}

/** A friend's chance of coming up: 1, plus days since you talked over 60, at most 2; never talked is 2 (NUDGE-9). */
export function reachWeight(days: number | undefined): number {
  return days === undefined ? 2 : 1 + Math.min(days, TIP_DAYS) / TIP_DAYS;
}

/**
 * Up to three friends for a nudge, by friend id: drawn at random, each by their weight, seeded by the nudge so a reload
 * shows the same people. Anyone you talked with in the last week is left out.
 */
export function reachOutPeople(friends: readonly { id: string }[], chat: ChatState, now: number, seed: string): string[] {
  const pool = friends.flatMap((f) => {
    const talk = lastTalk(chat, f.id);
    if (talk !== undefined && now - talk < RECENT) return [];
    return [{ id: f.id, w: reachWeight(talk === undefined ? undefined : (now - talk) / DAY) }];
  });
  const rand = seededRandom(seed);
  const picked: string[] = [];
  while (picked.length < 3 && pool.length) {
    let r = rand() * pool.reduce((sum, p) => sum + p.w, 0);
    let i = 0;
    while (i < pool.length - 1 && (r -= pool[i].w) >= 0) i++;
    picked.push(pool.splice(i, 1)[0].id);
  }
  return picked;
}

export type SharedMemory = { photoId: string; takenAt: number; art?: ArtKind; from: string };

/** Memories you two share: from your 1:1 chat and from group chats you're both in; three at most, oldest first. */
export function sharedMemories(friendId: string, chat: ChatState, groups: readonly { id: string; name: string; members: readonly string[] }[]): SharedMemory[] {
  const sources = [
    { id: conversationId("friend", friendId), from: "From your chat" },
    ...groups.filter((g) => g.members.includes(friendId)).map((g) => ({ id: conversationId("group", g.id), from: `From ${g.name}` })),
  ];
  const seen = new Set<string>();
  const all = sources.flatMap((s) =>
    visibleMessages(chat, s.id).flatMap((m) => {
      if (m.kind !== "memory" || seen.has(m.photoId)) return [];
      seen.add(m.photoId);
      return [{ photoId: m.photoId, takenAt: m.takenAt, ...(m.art ? { art: m.art } : {}), from: s.from }];
    }),
  );
  all.sort((a, b) => a.takenAt - b.takenAt);
  return all.slice(0, 3);
}
