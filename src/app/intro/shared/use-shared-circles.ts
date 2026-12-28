"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CircleGroup, Friend } from "@/components/home/types";
import { conversationId, type ChatAction, type ChatState } from "../messages/conversations";
import { inviteLinkFor, problemOf, sharedChat, sharedGroup, sharedPeople, type CircleLook, type SharedCircle, type SharedService } from "./shared-circles";

/** How often the app looks for news: while you're in Messages, and otherwise (SHARE-7). */
export const POLL_MS = { messages: 4_000, elsewhere: 20_000 };
/** How long greetings wait for the first answer before going ahead without it (SHARE-3). */
const READY_MS = 6_000;

export type SharedCircles = {
  groups: CircleGroup[];
  people: Friend[];
  /** The first answer is in, or isn't coming: greetings for new people may go ahead. */
  ready: boolean;
  has: (groupId: string) => boolean;
  owns: (groupId: string) => boolean;
  refresh: () => Promise<void>;
  sendText: (m: { id: string; conversationId: string; text: string; at: number }) => void;
  rename: (groupId: string, name: string) => Promise<void>;
  /** An invite link for a circle you started; the same one for as long as the app is open. */
  inviteLink: (groupId: string) => Promise<string>;
  /** Makes the circle the first time and only updates it after that, so a cancelled share never leaves a second one (SHARE-4). */
  start: (draftId: string, look: CircleLook) => Promise<{ circleId: string; link: string }>;
};

type Deps = { name: string; inMessages: boolean; chat: ChatState; dispatch: (a: ChatAction) => void };
const NONE: SharedCircle[] = [];

// TODO(re-evaluate when circles open beyond the friends test): asking every few seconds is simple but wasteful; push new messages instead.
/** Shared circles and their chats, kept up to date while the app is open (docs/specs/shared-circles.md). Without a service it does nothing. */
export function useSharedCircles(service: SharedService | undefined, { name, inMessages, chat, dispatch }: Deps): SharedCircles {
  const api = service?.api;
  const origin = service?.origin ?? "";
  const status = service?.account.status;
  const userId = service?.account.status === "in" ? service.account.userId : null;
  const [held, setHeld] = useState<{ by: string; circles: SharedCircle[] } | null>(null);
  const [answered, setAnswered] = useState(false);
  // Once settled it stays settled: signing in partway through joining must not start the greetings over.
  if (status === "out" && !answered) setAnswered(true);
  const circles = held && held.by === userId ? held.circles : NONE;

  const latest = useRef({ chat, userId });
  useEffect(() => {
    latest.current = { chat, userId };
  });

  useEffect(() => {
    if (!service) return;
    const id = setTimeout(() => setAnswered(true), READY_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, from when the app opens
  }, []);

  const sending = useRef(new Set<string>());
  const deliver = useCallback(
    async (conversation: string, m: { id: string; text: string }) => {
      if (!api || sending.current.has(m.id)) return;
      sending.current.add(m.id);
      try {
        await api.send(conversation.slice("group:".length), { id: m.id, text: m.text });
        dispatch({ type: "settle", conversationId: conversation, id: m.id });
      } catch (e) {
        const p = problemOf(e);
        dispatch({ type: "settle", conversationId: conversation, id: m.id, status: p === "offline" || p === "slow-down" ? "waiting" : "failed" });
      } finally {
        sending.current.delete(m.id);
      }
    },
    [api, dispatch],
  );

  const named = useRef("");
  const refresh = useCallback(async () => {
    if (!api || !userId) return;
    try {
      // Your name, as your friends will see it (SHARE-6); tried again with every look until it's saved.
      const key = `${userId} ${name}`;
      if (name && named.current !== key)
        await api.setName(name).then(
          () => void (named.current = key),
          () => {},
        );
      const [list, messages] = await Promise.all([api.circles(), api.messages()]);
      // Signed out, or someone else signed in, while this was on its way.
      if (latest.current.userId !== userId) return;
      setHeld((h) => (h?.by === userId && JSON.stringify(h.circles) === JSON.stringify(list) ? h : { by: userId, circles: list }));
      dispatch({ type: "sync", by: userId, circles: list.map((c) => conversationId("group", c.id)), messages: sharedChat(messages) });
      for (const c of Object.values(latest.current.chat.conversations))
        if (c.shared) for (const m of c.messages) if (m.kind === "text" && (m.status === "sending" || m.status === "waiting")) void deliver(c.id, m);
    } catch {
      // Offline: what's already here stays, and the next look tries again.
    } finally {
      setAnswered(true);
    }
  }, [api, userId, name, dispatch, deliver]);

  // Signing out takes the circles and their messages off this device (SHARE-2).
  useEffect(() => {
    if (status === "out") dispatch({ type: "sync", by: null, circles: [], messages: [] });
  }, [status, dispatch]);

  const every = inMessages ? POLL_MS.messages : POLL_MS.elsewhere;
  useEffect(() => {
    if (!userId) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = async () => {
      clearTimeout(timer);
      if (document.visibilityState !== "hidden") await refresh();
      if (!live) return;
      clearTimeout(timer);
      timer = setTimeout(look, every);
    };
    const onShow = () => {
      if (document.visibilityState !== "hidden") void look();
    };
    void look();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [userId, refresh, every]);

  const links = useRef(new Map<string, string>());
  const started = useRef(new Map<string, { circleId: string; look: string }>());

  const groups = useMemo(() => circles.map(sharedGroup), [circles]);
  const people = useMemo(() => sharedPeople(circles), [circles]);

  const inviteLink = async (groupId: string) => {
    const key = `${userId} ${groupId}`;
    const known = links.current.get(key);
    if (known) return known;
    const link = inviteLinkFor(origin, await api!.invite(groupId));
    links.current.set(key, link);
    return link;
  };

  return {
    groups,
    people,
    ready: !service || answered,
    has: (id) => circles.some((c) => c.id === id),
    owns: (id) => circles.some((c) => c.id === id && c.role === "owner"),
    refresh,
    sendText: (m) => {
      dispatch({ type: "sendText", ...m, shared: true });
      if (m.text.trim()) void deliver(m.conversationId, { id: m.id, text: m.text.trim() });
    },
    rename: async (id, to) => {
      await api!.update(id, { name: to });
      await refresh();
    },
    inviteLink,
    start: async (draftId, look) => {
      const key = `${userId} ${draftId}`;
      const now = JSON.stringify(look);
      let made = started.current.get(key);
      if (!made) made = { circleId: (await api!.create(look)).id, look: now };
      else if (made.look !== now) {
        await api!.update(made.circleId, look);
        made = { ...made, look: now };
      }
      started.current.set(key, made);
      const link = await inviteLink(made.circleId);
      return { circleId: made.circleId, link };
    },
  };
}
