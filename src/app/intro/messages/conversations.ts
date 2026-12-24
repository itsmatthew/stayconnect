// Pure chat state and the sealed-until-reply rules (docs/specs/messages.md, MSG-2–5).
// A memory the user sends is kept apart in `sealed` until someone in that chat replies;
// until then nothing the sender sees (thread, list order, glow, "Delivered") knows it exists.

import type { ArtKind } from "@/components/home/types";

/** The user's own sender id. */
export const ME = "me";

type Base = { id: string; from: string; at: number };
/** `fileDated`: `takenAt` is the file's modified date, not a capture date (docs/specs/daily5.md, D5-4). `art`: demo memories have no stored photo, so they draw this. */
type MemoryFields = { photoId: string; takenAt: number; note: string; fileDated?: true; art?: ArtKind };
/** `note`: a small line in the thread, not a bubble (docs/specs/group-rename.md, RENAME-5). `name` is the group's new name. */
/** On its way to a shared circle (docs/specs/shared-circles.md, SHARE-8): `waiting` will be tried again, `failed` won't. No status: it's there. */
export type SendStatus = "sending" | "waiting" | "failed";
export type ChatMessage = (Base & { kind: "text"; text: string; status?: SendStatus }) | (Base & { kind: "memory" } & MemoryFields) | (Base & { kind: "note"; name: string });

/** `id` is "group:<group id>" or "friend:<friend id>". */
export type Conversation = { id: string; messages: ChatMessage[]; lastOpenedAt: number; /** Its messages come from the server. */ shared?: true };

export type SealedMemory = { id: string; conversationId: string; photoId: string; takenAt: number; note: string; sentAt: number; fileDated?: true; /** Still to be sent to a shared circle; gone from here once it is (SHARE-11). */ shared?: true };

export type ChatState = { conversations: Record<string, Conversation>; sealed: SealedMemory[]; /** Whose shared chats these are: another account on this device never sees them. */ sharedBy?: string };

export type ChatAction =
  | { type: "sendMemory"; id: string; conversationId: string; photoId: string; takenAt: number; note: string; at: number; fileDated?: true; shared?: true }
  /** A photo for a shared circle got there, or never will. */
  | { type: "photoOut"; id: string }
  | { type: "sendText"; id: string; conversationId: string; text: string; at: number; shared?: true }
  /** Everything the server has for this person's circles; `by` null when signed out. */
  | { type: "sync"; by: string | null; circles: readonly string[]; messages: readonly { conversationId: string; message: ChatMessage }[] }
  /** A shared message got there (no status) or didn't. */
  | { type: "settle"; conversationId: string; id: string; status?: SendStatus }
  | { type: "receiveReply"; id: string; conversationId: string; from: string; text: string; at: number }
  | { type: "rename"; id: string; conversationId: string; by: string; name: string; at: number }
  | { type: "open"; conversationId: string; at: number }
  | { type: "load"; state: ChatState };

export function initialChatState(seed: readonly Conversation[]): ChatState {
  return { conversations: Object.fromEntries(seed.map((c) => [c.id, c])), sealed: [] };
}

const empty = (id: string): Conversation => ({ id, messages: [], lastOpenedAt: 0 });

function append(state: ChatState, conversationId: string, messages: ChatMessage[], patch: Partial<Conversation> = {}): ChatState {
  const c = state.conversations[conversationId] ?? empty(conversationId);
  return {
    ...state,
    conversations: { ...state.conversations, [conversationId]: { ...c, ...patch, messages: [...c.messages, ...messages] } },
  };
}

/** Opened now, or as of the newest message if the server's clock is ahead of this device's. */
const seenUpTo = (c: Conversation, at: number) => (c.shared ? Math.max(at, ...c.messages.map((m) => m.at)) : at);

function withStatus(m: Extract<ChatMessage, { kind: "text" }>, status?: SendStatus): ChatMessage {
  const next = { ...m };
  delete next.status;
  return status ? { ...next, status } : next;
}
const unsent = (m: ChatMessage) => m.kind === "text" && !!m.status;

/** The server's messages replace this device's copies; what hasn't got there yet stays, last. Chats that aren't this person's go. */
function sync(state: ChatState, { by, circles, messages }: Extract<ChatAction, { type: "sync" }>): ChatState {
  const mine = new Set(state.sharedBy === by ? circles : []);
  const conversations = Object.fromEntries(Object.entries(state.conversations).filter(([id, c]) => !c.shared || mine.has(id)));
  const sealed = state.sealed.filter((m) => !m.shared || mine.has(m.conversationId));
  let changed = sealed.length !== state.sealed.length || Object.keys(conversations).length !== Object.keys(state.conversations).length || (state.sharedBy ?? null) !== by;
  for (const id of circles) {
    const c = conversations[id] ?? empty(id);
    const theirs = messages.filter((m) => m.conversationId === id).map((m) => m.message);
    const known = new Set(theirs.map((m) => m.id));
    // Photos end after 60 days (BE-6), so one the server no longer has goes from here too.
    const kept = c.messages.filter((m) => !known.has(m.id) && m.kind !== "memory");
    const next = [...[...kept.filter((m) => !unsent(m)), ...theirs].sort((a, b) => a.at - b.at), ...kept.filter(unsent)];
    if (c.shared && JSON.stringify(next) === JSON.stringify(c.messages)) continue;
    conversations[id] = { ...c, shared: true, messages: next };
    changed = true;
  }
  if (!changed) return state;
  return { conversations, sealed, ...(by ? { sharedBy: by } : {}) };
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "sendMemory": {
      const { id, conversationId, photoId, takenAt, note, at, fileDated, shared } = action;
      return { ...state, sealed: [...state.sealed, { id, conversationId, photoId, takenAt, note, sentAt: at, ...(fileDated ? { fileDated } : {}), ...(shared ? { shared } : {}) }] };
    }
    case "photoOut":
      return { ...state, sealed: state.sealed.filter((m) => m.id !== action.id) };
    case "sendText": {
      const text = action.text.trim();
      if (!text) return state;
      const msg: ChatMessage = { id: action.id, kind: "text", from: ME, at: action.at, text, ...(action.shared ? { status: "sending" as const } : {}) };
      return append(state, action.conversationId, [msg], { lastOpenedAt: action.at, ...(action.shared ? { shared: true as const } : {}) });
    }
    case "sync":
      return sync(state, action);
    case "settle": {
      const c = state.conversations[action.conversationId];
      if (!c?.messages.some((m) => m.id === action.id)) return state;
      const messages = c.messages.map((m) => (m.id === action.id && m.kind === "text" ? withStatus(m, action.status) : m));
      return { ...state, conversations: { ...state.conversations, [c.id]: { ...c, messages } } };
    }
    case "receiveReply": {
      const { conversationId } = action;
      const unsealed: ChatMessage[] = state.sealed
        .filter((m) => m.conversationId === conversationId)
        .map((m) => ({
          id: m.id,
          kind: "memory",
          from: ME,
          at: m.sentAt,
          photoId: m.photoId,
          takenAt: m.takenAt,
          note: m.note,
          ...(m.fileDated ? { fileDated: m.fileDated } : {}),
        }));
      const reply: ChatMessage = { id: action.id, kind: "text", from: action.from, at: action.at, text: action.text };
      const next = append(state, conversationId, [...unsealed, reply]);
      return { ...next, sealed: state.sealed.filter((m) => m.conversationId !== conversationId) };
    }
    case "rename": {
      const msg: ChatMessage = { id: action.id, kind: "note", from: action.by, at: action.at, name: action.name };
      return append(state, action.conversationId, [msg], action.by === ME ? { lastOpenedAt: action.at } : {});
    }
    case "open": {
      const c = state.conversations[action.conversationId];
      if (!c) return state;
      return { ...state, conversations: { ...state.conversations, [c.id]: { ...c, lastOpenedAt: seenUpTo(c, action.at) } } };
    }
    case "load":
      return action.state;
  }
}

/** What the sender sees in the thread. Sealed memories are never in here. */
export function visibleMessages(state: ChatState, conversationId: string): readonly ChatMessage[] {
  return state.conversations[conversationId]?.messages ?? [];
}

/** When the chat last moved: its newest visible message. */
export function lastActivity(state: ChatState, conversationId: string): number | undefined {
  const ms = visibleMessages(state, conversationId);
  return ms.length ? Math.max(...ms.map((m) => m.at)) : undefined;
}

const last = (state: ChatState, conversationId: string) => visibleMessages(state, conversationId).at(-1);

/** Something new: the last visible message is someone else's and arrived after the chat was last opened. */
export function hasNew(state: ChatState, conversationId: string): boolean {
  const m = last(state, conversationId);
  return !!m && m.from !== ME && m.at > (state.conversations[conversationId]?.lastOpenedAt ?? 0);
}

/** "Delivered" shows under my last message only when it's the last visible message. A note isn't a message (RENAME-6). */
export function showsDelivered(state: ChatState, conversationId: string): boolean {
  const m = last(state, conversationId);
  return m?.from === ME && m.kind !== "note" && !unsent(m);
}

/** What to say under my last message while it isn't there yet (SHARE-8). */
export function sendStatus(state: ChatState, conversationId: string): SendStatus | undefined {
  const m = last(state, conversationId);
  return m?.kind === "text" ? m.status : undefined;
}

/** Conversations with a visible message, minus the pinned ones, most recent activity first. */
export function listOrder(state: ChatState, exclude: ReadonlySet<string>): string[] {
  return Object.keys(state.conversations)
    .filter((id) => !exclude.has(id) && visibleMessages(state, id).length > 0)
    .sort((a, b) => lastActivity(state, b)! - lastActivity(state, a)!);
}

/** Conversations holding sealed memories, in the order they were first sealed. */
export function sealedCounts(state: ChatState): { conversationId: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const m of state.sealed) if (!m.shared) counts.set(m.conversationId, (counts.get(m.conversationId) ?? 0) + 1);
  return Array.from(counts, ([conversationId, count]) => ({ conversationId, count }));
}

export function conversationId(kind: "group" | "friend", id: string): string {
  return `${kind}:${id}`;
}
