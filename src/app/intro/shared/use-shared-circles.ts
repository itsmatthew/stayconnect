"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CircleGroup, Friend } from "@/components/home/types";
import { conversationId, type ChatAction, type ChatState } from "../messages/conversations";
import type { PhotoStore } from "../daily5/photo-store";
import type { SealedMemory } from "../messages/conversations";
import { inviteLinkFor, problemOf, sharedChat, sharedGroup, sharedImageOf, sharedPeople, type CircleLook, type OutgoingPhoto, type ReactionTarget, type ReactWith, type SharedCircle, type SharedClassic, type SharedProblem, type SharedReaction, type SharedService } from "./shared-circles";

/** How often the app looks for news: while you're in Messages, and otherwise (SHARE-7). */
export const POLL_MS = { messages: 4_000, elsewhere: 20_000 };
/** How long greetings wait for the first answer before going ahead without it (SHARE-3). */
const READY_MS = 6_000;
/** How long a photo that didn't go out waits before the next try: 5 s, then twice as long each time, up to 5 minutes. A photo is too big to resend with every look. */
export const photoWait = (tries: number) => Math.min(5_000 * 2 ** (tries - 1), 300_000);

/** Why a photo from Daily 5 won't be sent. */
const NEVER: Partial<Record<SharedProblem, string>> = {
  alone: "Your photo wasn’t sent: nobody else is in that circle yet.",
  "slow-down": "Your photo wasn’t sent: that’s 60 today. Try again tomorrow.",
};

export type SharedCircles = {
  groups: CircleGroup[];
  people: Friend[];
  /** The first answer is in, or isn't coming: greetings for new people may go ahead. */
  ready: boolean;
  has: (groupId: string) => boolean;
  owns: (groupId: string) => boolean;
  refresh: () => Promise<void>;
  sendText: (m: { id: string; conversationId: string; text: string; at: number }) => void;
  /** A Daily 5 photo: sealed, and tried again until it's there (SHARE-11). */
  sendPhoto: (m: Omit<SealedMemory, "sentAt" | "shared"> & { at: number }) => void;
  /** A photo from the chat, seen by everyone at once. Rejects if it didn't go out (SHARE-12). */
  sendChatPhoto: (groupId: string, photo: Omit<OutgoingPhoto, "id" | "caption" | "sealed">) => Promise<void>;
  /** On any message or photo in your circles, and each circle's classics (docs/specs/reactions.md). */
  reactions: readonly SharedReaction[];
  classics: readonly SharedClassic[];
  react: (groupId: string, on: ReactionTarget, using: ReactWith) => Promise<void>;
  takeBack: (reactionId: string) => Promise<void>;
  addClassic: (groupId: string, image: Blob) => Promise<void>;
  removeClassic: (classicId: string) => Promise<void>;
  /** The Daily 5 store, plus photos friends sent, for drawing chats. */
  photos: PhotoStore | null;
  rename: (groupId: string, name: string) => Promise<void>;
  /** An invite link for a circle you started; the same one for as long as the app is open. */
  inviteLink: (groupId: string) => Promise<string>;
  /** Makes the circle the first time and only updates it after that, so a cancelled share never leaves a second one (SHARE-4). */
  start: (draftId: string, look: CircleLook) => Promise<{ circleId: string; link: string }>;
};

type Deps = { store: PhotoStore | null; /** Something the person should know about a photo they sent. */ onNotice: (text: string) => void; name: string; inMessages: boolean; chat: ChatState; dispatch: (a: ChatAction) => void };
type Extras = { by: string; reactions: SharedReaction[]; classics: SharedClassic[] };
const NONE: SharedCircle[] = [];
const NO_EXTRAS = { reactions: [], classics: [] };

// TODO(re-evaluate when circles open beyond the friends test): asking every few seconds is simple but wasteful; push new messages instead.
/** Shared circles and their chats, kept up to date while the app is open (docs/specs/shared-circles.md). Without a service it does nothing. */
export function useSharedCircles(service: SharedService | undefined, { store, onNotice, name, inMessages, chat, dispatch }: Deps): SharedCircles {
  const api = service?.api;
  const origin = service?.origin ?? "";
  const status = service?.account.status;
  const userId = service?.account.status === "in" ? service.account.userId : null;
  const [held, setHeld] = useState<{ by: string; circles: SharedCircle[] } | null>(null);
  const [extras, setExtras] = useState<Extras | null>(null);
  const [answered, setAnswered] = useState(false);
  // Once settled it stays settled: signing in partway through joining must not start the greetings over.
  if (status === "out" && !answered) setAnswered(true);
  const circles = held && held.by === userId ? held.circles : NONE;

  const latest = useRef({ chat, userId, onNotice });
  useEffect(() => {
    latest.current = { chat, userId, onNotice };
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

  const tried = useRef(new Map<string, { times: number; next: number }>());
  const deliverPhoto = useCallback(
    async (m: Pick<SealedMemory, "id" | "conversationId" | "photoId" | "takenAt" | "note" | "fileDated">) => {
      const before = tried.current.get(m.id);
      if (!api || !store || sending.current.has(m.id) || (before && Date.now() < before.next)) return;
      sending.current.add(m.id);
      const over = (notice?: string) => {
        tried.current.delete(m.id);
        dispatch({ type: "photoOut", id: m.id });
        if (notice) latest.current.onNotice(notice);
      };
      try {
        const image = await store.image(m.photoId);
        if (!image) return over("Your photo wasn’t sent: it’s no longer on this device.");
        await api.sendPhoto(m.conversationId.slice("group:".length), { id: m.id, caption: m.note.trim(), takenAt: m.takenAt, fileDated: !!m.fileDated, sealed: true, image });
        over(before && "Your photo made it there.");
      } catch (e) {
        const p = problemOf(e);
        if (p !== "offline") return over(NEVER[p] ?? "Your photo couldn’t be sent.");
        const times = (before?.times ?? 0) + 1;
        tried.current.set(m.id, { times, next: Date.now() + photoWait(times) });
        if (times === 1) latest.current.onNotice("Your photo hasn’t gone out yet. We’ll keep trying while the app is open.");
      } finally {
        sending.current.delete(m.id);
      }
    },
    [api, store, dispatch],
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
      const [list, news] = await Promise.all([api.circles(), api.messages()]);
      // Signed out, or someone else signed in, while this was on its way.
      if (latest.current.userId !== userId) return;
      setHeld((h) => (h?.by === userId && JSON.stringify(h.circles) === JSON.stringify(list) ? h : { by: userId, circles: list }));
      const more = { by: userId, reactions: news.reactions, classics: news.classics };
      setExtras((x) => (JSON.stringify(x) === JSON.stringify(more) ? x : more));
      dispatch({ type: "sync", by: userId, circles: list.map((c) => conversationId("group", c.id)), messages: sharedChat(news.messages, news.photos) });
      for (const c of Object.values(latest.current.chat.conversations))
        if (c.shared) for (const m of c.messages) if (m.kind === "text" && (m.status === "sending" || m.status === "waiting")) void deliver(c.id, m);
      const mine = new Set(list.map((c) => conversationId("group", c.id)));
      for (const m of latest.current.chat.sealed) if (m.shared && mine.has(m.conversationId)) void deliverPhoto(m);
    } catch {
      // Offline: what's already here stays, and the next look tries again.
    } finally {
      setAnswered(true);
    }
  }, [api, userId, name, dispatch, deliver, deliverPhoto]);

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

  // Friends' photos, fetched once while the app is open and never kept on the device.
  const images = useRef(new Map<string, Promise<Blob | undefined>>());
  useEffect(() => {
    const held = images.current;
    return () => held.clear();
  }, [userId]);
  const photos = useMemo<PhotoStore | null>(() => {
    if (!store || !api) return store;
    const image = (photoId: string) => {
      const of = sharedImageOf(photoId);
      if (!of) return store.image(photoId);
      const known = images.current.get(photoId);
      if (known) return known;
      const loading = api
        .image(of)
        .catch(() => api.image(of))
        .catch(() => {
          images.current.delete(photoId);
          return undefined;
        });
      images.current.set(photoId, loading);
      return loading;
    };
    return { ...store, image };
  }, [store, api]);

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

  /** Does it, then looks at once so it shows. */
  const then = async (work: Promise<void>) => {
    await work;
    await refresh();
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
    sendPhoto: (m) => {
      dispatch({ type: "sendMemory", ...m, shared: true });
      void deliverPhoto(m);
    },
    sendChatPhoto: async (id, photo) => {
      await api!.sendPhoto(id, { ...photo, id: crypto.randomUUID(), caption: "", sealed: false });
      await refresh();
    },
    ...(extras && extras.by === userId ? { reactions: extras.reactions, classics: extras.classics } : NO_EXTRAS),
    react: (id, on, using) => then(api!.react(id, on, using)),
    takeBack: (id) => then(api!.takeBack(id)),
    addClassic: (id, image) => then(api!.addClassic(id, image)),
    removeClassic: (id) => then(api!.removeClassic(id)),
    photos,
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
