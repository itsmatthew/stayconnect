import { describe, expect, it } from "vitest";
import { chatReducer, hasNew, initialChatState, ME, sendStatus, showsDelivered, visibleMessages, type ChatAction, type ChatMessage, type ChatState } from "@/app/intro/messages/conversations";

const G = "group:g1";
const text = (id: string, at: number, from = "bea"): ChatMessage => ({ id, kind: "text", from, at, text: id });
const run = (...as: ChatAction[]): ChatState => as.reduce(chatReducer, initialChatState([]));
const sync = (messages: ChatMessage[], by: string | null = "alice", circles = [G]): ChatAction => ({ type: "sync", by, circles, messages: messages.map((message) => ({ conversationId: G, message })) });
const send = (id: string, at: number): ChatAction => ({ type: "sendText", id, conversationId: G, text: id, at, shared: true });
const ids = (s: ChatState) => visibleMessages(s, G).map((m) => m.id);

describe("shared chat state (SHARE-2, SHARE-8)", () => {
  it("SHARE-8: a message is Sending until the server has it", () => {
    let s = run(sync([]), send("a", 10));
    expect(sendStatus(s, G)).toBe("sending");
    expect(showsDelivered(s, G)).toBe(false);
    s = chatReducer(s, { type: "settle", conversationId: G, id: "a" });
    expect(sendStatus(s, G)).toBeUndefined();
    expect(showsDelivered(s, G)).toBe(true);
  });

  it("SHARE-8: the server's copy replaces mine, never doubles it, and settles it", () => {
    const s = run(sync([]), send("a", 10), sync([text("b", 5), text("a", 12, ME)]));
    expect(ids(s)).toEqual(["b", "a"]);
    expect(sendStatus(s, G)).toBeUndefined();
  });

  it("SHARE-8: an unsent message stays, last, through a look for news", () => {
    const s = run(sync([]), send("a", 10), { type: "settle", conversationId: G, id: "a", status: "waiting" }, sync([text("b", 50)]));
    expect(ids(s)).toEqual(["b", "a"]);
    expect(sendStatus(s, G)).toBe("waiting");
  });

  it("SHARE-8: a message settled after the server answered isn't lost", () => {
    const s = run(sync([]), send("a", 10), { type: "settle", conversationId: G, id: "a" }, sync([text("b", 5)]));
    expect(ids(s)).toEqual(["b", "a"]);
  });

  it("SHARE-7: nothing new leaves the state as it is", () => {
    const s = run(sync([text("b", 5)]));
    expect(chatReducer(s, sync([text("b", 5)]))).toBe(s);
  });

  it("SHARE-7: an opened chat isn't new again when the server's clock is ahead", () => {
    const s = run(sync([text("b", 500)]));
    expect(hasNew(s, G)).toBe(true);
    expect(hasNew(chatReducer(s, { type: "open", conversationId: G, at: 100 }), G)).toBe(false);
  });

  it("SHARE-11: a photo waits in the outbox, never in the thread, until it's out", () => {
    const photo: ChatAction = { type: "sendMemory", id: "p", conversationId: G, photoId: "x", takenAt: 1, note: "", at: 9, shared: true };
    const s = run(sync([]), photo, sync([text("b", 5)]));
    expect(ids(s)).toEqual(["b"]);
    expect(s.sealed).toHaveLength(1);
    expect(chatReducer(s, { type: "photoOut", id: "p" }).sealed).toEqual([]);
    expect(chatReducer(s, sync([], null, [])).sealed).toEqual([]);
  });

  it("SHARE-13: a photo the server no longer has goes from the chat", () => {
    const photo: ChatMessage = { id: "p", kind: "memory", from: "bea", at: 3, photoId: "shared:p", takenAt: 1, note: "" };
    const s = run(sync([photo, text("b", 5)]));
    expect(ids(s)).toEqual(["p", "b"]);
    expect(ids(chatReducer(s, sync([text("b", 5)])))).toEqual(["b"]);
  });

  it("SHARE-2: signing out, another account, or leaving the circle removes the messages, and only those", () => {
    const local: ChatAction = { type: "sendText", id: "mine", conversationId: "group:local", text: "x", at: 1 };
    const s = run(local, sync([text("b", 5)]), send("unsent", 6));
    for (const [after, left] of [
      [sync([], null, []), []],
      [sync([], "carol"), []],
      [sync([], "alice", []), []],
    ] as const) {
      const next = chatReducer(s, after);
      expect(ids(next)).toEqual(left);
      expect(visibleMessages(next, "group:local")).toHaveLength(1);
    }
  });
});
