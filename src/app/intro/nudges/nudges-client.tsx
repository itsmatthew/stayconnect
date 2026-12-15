"use client";

import { useEffect, useRef, useState } from "react";
import type { Ring } from "@/components/circle/types";
import type { Friend } from "@/components/home/types";
import { CheckInCard } from "@/components/nudges/check-in";
import { NudgesSettings } from "@/components/nudges/nudges-settings";
import { PICKED, ReachOutSent, ReachOutShare, ReachOutSheet } from "@/components/nudges/reach-out";
import { photoDate } from "../daily5/photo-date";
import type { PhotoStore } from "../daily5/photo-store";
import { fileKey } from "../daily5/import-photos";
import type { Share } from "../mail/mail";
import { conversationId, type ChatAction, type ChatState } from "../messages/conversations";
import { usePhotoUrls } from "../messages/use-photo-urls";
import { usePickedPhoto } from "../use-picked-photo";
import { checkInReducer, MOODS, ROUGH_TEXT, type CheckInState, type Mood } from "./check-in";
import { reachOutPeople, sharedMemories } from "./reach-out";
import { checkInDue, dueReachOut, reachBase, weekKey } from "./schedule";
import { orderPeople, pickNote, REACH_NOTES } from "./settings";
import { startersFor, themeAt, THEMES, type ReachTheme } from "./themes";
import type { NudgeAction, NudgeState } from "./state";

const MINUTE = 60_000;

export type NudgeDeps = {
  state: NudgeState;
  loaded: boolean;
  dispatch: (a: NudgeAction) => void;
  now: () => number;
  friends: readonly Friend[];
  placements: Readonly<Record<string, Ring | undefined>>;
  chat: ChatState;
  chatDispatch: (a: ChatAction) => void;
  groups: readonly { id: string; name: string; members: readonly string[] }[];
  photos: PhotoStore | null;
  decode: (f: File) => Promise<Blob>;
  share: Share;
  /** Nothing else is showing (Circles, the intro over, no gift, tour or start-a-circle): a due nudge may come (NUDGE-8). */
  free: boolean;
};

/** A reach-out nudge: its theme, who came up, and when it showed (`at`). */
type Open = { kind: "checkIn"; due: boolean; at: CheckInState } | { kind: "reach"; theme: ReachTheme; people: string[]; done: string[]; flow?: Flow; sent?: string; at: number };
/** `from`: the starter you tapped, so changed words can be kept for this friend (NUDGE-19). */
type Flow = { friendId: string; selected?: string; note: string; from?: { base: string; text: string } };

/**
 * The nudges that come by themselves (docs/specs/nudges.md, NUDGE-8 to NUDGE-17): the Sunday check-in first, then a due
 * reach-out nudge, one at a time, only while nothing else is showing. `checkInNow` opens the check-in at once (NUDGE-3).
 */
export function NudgesHost({ deps, checkInNow, onOpenSettings, onShowing }: { deps: NudgeDeps; checkInNow: number; onOpenSettings: () => void; /** Told whether something is up, so nothing else comes over it (PLAN-6). */ onShowing?: (on: boolean) => void }) {
  const { state, loaded, now, friends, chat, dispatch } = deps;
  const [open, setOpen] = useState<Open | null>(null);
  const [asked, setAsked] = useState(checkInNow);
  // Due times pass while the app is open: look again every minute.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), MINUTE);
    return () => clearInterval(id);
  }, []);

  // "Check in now" (NUDGE-3): settled during render, like any other state change from a prop.
  if (checkInNow !== asked) {
    setAsked(checkInNow);
    setOpen({ kind: "checkIn", due: false, at: { step: "ask" } });
  }

  const t = now();
  // The first reach-out nudge is counted from the first time nudges load (NUDGE-8).
  const started = state.log.startedAt !== undefined;
  useEffect(() => {
    if (loaded && !started) dispatch({ type: "start", at: now() });
  }, [loaded, started, dispatch, now]);

  if (!open && loaded && deps.free) {
    if (checkInDue(t, state.settings, state.log)) {
      setOpen({ kind: "checkIn", due: true, at: { step: "ask" } });
    } else if (friends.length && dueReachOut(t, state.settings, state.log)) {
      // With nobody to suggest yet, it stays due.
      const people = reachOutPeople(friends, chat, t, `reach:${reachBase(state.log)}`);
      if (people.length) setOpen({ kind: "reach", theme: themeAt(state.log.reachCount), people, done: [], at: t });
    }
  }

  return <Showing open={open} setOpen={setOpen} deps={deps} onOpenSettings={onOpenSettings} onShowing={onShowing} />;
}

function Showing({ open, setOpen, deps, onOpenSettings, onShowing }: { open: Open | null; setOpen: (o: Open | null) => void; deps: NudgeDeps; onOpenSettings: () => void; onShowing?: (on: boolean) => void }) {
  const { dispatch } = deps;
  const up = !!open;
  useEffect(() => onShowing?.(up), [up, onShowing]);
  // A reach-out nudge has shown: the next is counted from now, with the next theme (NUDGE-8).
  const reachedAt = open?.kind === "reach" ? open.at : undefined;
  useEffect(() => {
    if (reachedAt !== undefined) dispatch({ type: "reached", at: reachedAt });
  }, [reachedAt, dispatch]);
  if (!open) return null;
  if (open.kind === "checkIn") return <CheckIn deps={deps} open={open} setOpen={setOpen} onOpenSettings={onOpenSettings} />;
  return <ReachOut deps={deps} open={open} setOpen={setOpen} />;
}

function CheckIn({ deps, open, setOpen, onOpenSettings }: { deps: NudgeDeps; open: Extract<Open, { kind: "checkIn" }>; setOpen: (o: Open | null) => void; onOpenSettings: () => void }) {
  const { state, dispatch, now, friends } = deps;
  const at = open.at;
  const week = weekKey(now());
  const byId = new Map(friends.map((f) => [f.id, f]));
  const people = state.settings.people.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  const go = (next: CheckInState) => setOpen({ ...open, at: next });
  const close = () => {
    // Closing a due check-in before answering skips this week (NUDGE-13).
    if (at.step === "ask" && open.due) dispatch({ type: "checkIn", week, answer: "skipped" });
    setOpen(null);
  };
  return (
    <CheckInCard
      step={at.step}
      moods={MOODS}
      people={people}
      onAnswer={(mood: Mood) => {
        dispatch({ type: "checkIn", week, answer: mood });
        go(checkInReducer(at, { type: "answer", mood }));
      }}
      onTell={() => go(checkInReducer(at, { type: "tell" }))}
      onNotNow={() => go(checkInReducer(at, { type: "notNow" }))}
      onShare={() =>
        void deps.share.share({ text: ROUGH_TEXT }).then((r) => {
          if (r !== "cancelled") go(checkInReducer(at, { type: "shared" }));
        })
      }
      onPickPeople={() => {
        setOpen(null);
        onOpenSettings();
      }}
      onClose={close}
    />
  );
}

function ReachOut({ deps, open, setOpen }: { deps: NudgeDeps; open: Extract<Open, { kind: "reach" }>; setOpen: (o: Open | null) => void }) {
  const { friends, chat, now } = deps;
  const byId = new Map(friends.map((f) => [f.id, f]));
  const flow = open.flow;
  const theme = THEMES[open.theme];
  const shared = flow && theme.photos ? sharedMemories(flow.friendId, chat, deps.groups) : [];
  const urls = usePhotoUrls(deps.photos, shared.flatMap((m) => (m.art ? [] : [m.photoId])));
  const picked = usePickedPhoto(deps.decode);
  const file = useRef<File | null>(null);
  const [sending, setSending] = useState(false);

  if (open.sent) {
    const f = byId.get(open.sent)!;
    return (
      <ReachOutSent
        name={f.name}
        look={f.look}
        faces={open.people.map((id) => ({ id, look: byId.get(id)!.look, done: open.done.includes(id) }))}
        onDone={() => setOpen({ ...open, sent: undefined })}
      />
    );
  }

  if (flow) {
    const f = byId.get(flow.friendId)!;
    const setFlow = (patch: Partial<Flow>) => setOpen({ ...open, flow: { ...flow, ...patch } });
    // A photo from your camera roll needs the photo store open to join My photos.
    const canSend = !sending && (!theme.photos ? !!flow.note.trim() : !!flow.selected && (flow.selected !== PICKED || (!!picked.pending && !!deps.photos)));
    const finish = () => {
      if (flow.from) deps.dispatch({ type: "starter", friendId: flow.friendId, base: flow.from.base, text: flow.note });
      picked.drop();
      file.current = null;
      setSending(false);
      setOpen({ ...open, flow: undefined, done: [...open.done, flow.friendId], sent: flow.friendId });
    };
    const send = async () => {
      const to = conversationId("friend", flow.friendId);
      const at = now();
      if (!theme.photos) {
        deps.chatDispatch({ type: "sendText", id: crypto.randomUUID(), conversationId: to, text: flow.note.trim(), at });
        return finish();
      }
      const memory = shared.find((m) => m.photoId === flow.selected);
      if (memory) {
        deps.chatDispatch({ type: "sendMemory", id: crypto.randomUUID(), conversationId: to, photoId: memory.photoId, takenAt: memory.takenAt, note: flow.note.trim(), at });
        return finish();
      }
      // From your camera roll: it joins My photos first, as Daily 5's pools hold your photos (NUDGE-10).
      const store = deps.photos;
      const image = picked.pending?.image;
      if (!store || !image || !file.current) return;
      setSending(true);
      const key = fileKey(file.current);
      const dating = await photoDate(file.current);
      const existing = (await store.has("mine", key)) ? (await store.list()).find((p) => p.pool === "mine" && p.fileKey === key) : undefined;
      const photoId = existing?.id ?? (await store.add({ pool: "mine", fileKey: key, ...dating, image }));
      deps.chatDispatch({ type: "sendMemory", id: crypto.randomUUID(), conversationId: to, photoId, takenAt: dating.takenAt, ...(dating.fileDated ? { fileDated: dating.fileDated } : {}), note: flow.note.trim(), at });
      finish();
    };
    return (
      <ReachOutShare
        kicker={theme.kicker}
        photos={theme.photos}
        name={f.name}
        look={f.look}
        tiles={shared.map((m) => ({ id: m.photoId, src: urls[m.photoId], art: m.art, from: m.from }))}
        selected={flow.selected}
        onSelect={(id) => setFlow({ selected: id })}
        picked={picked.pending ? { src: picked.pending.url } : undefined}
        onPickFile={(f) => {
          file.current = f;
          void picked.choose(f);
          setFlow({ selected: PICKED });
        }}
        starters={startersFor(open.theme, flow.friendId, deps.state.starters)}
        onStarter={(from) => setFlow({ note: from.text, from })}
        note={flow.note}
        onNote={(note) => setFlow({ note })}
        canSend={canSend}
        onSend={() => void send()}
        onBack={() => {
          picked.drop();
          file.current = null;
          setOpen({ ...open, flow: undefined });
        }}
      />
    );
  }

  return (
    <ReachOutSheet
      line={theme.line}
      action={theme.action}
      rows={open.people.map((id) => {
        const f = byId.get(id)!;
        return { id, name: f.name, look: f.look, done: open.done.includes(id) };
      })}
      onAction={(id) => setOpen({ ...open, flow: { friendId: id, note: "" } })}
      onClose={() => setOpen(null)}
    />
  );
}

/** Me → Nudges & check-ins (NUDGE-1 to NUDGE-6). */
export function NudgesSettingsClient({ deps, onCheckInNow, onBack }: { deps: Pick<NudgeDeps, "state" | "dispatch" | "friends" | "placements">; onCheckInNow: () => void; onBack: () => void }) {
  const { settings } = deps.state;
  const people = orderPeople(deps.friends, deps.placements).map((f) => ({ id: f.id, name: f.name, look: f.look, picked: settings.people.includes(f.id) }));
  return (
    <NudgesSettings
      people={people}
      pickNote={pickNote(people.filter((p) => p.picked).length)}
      onTogglePerson={(id) => deps.dispatch({ type: "person", id })}
      sunday={settings.sunday}
      onSunday={(on) => deps.dispatch({ type: "sunday", on })}
      onCheckInNow={onCheckInNow}
      reachOut={settings.reachOut}
      onReachOut={(on) => deps.dispatch({ type: "reachOut", on })}
      freqNote={settings.reachOut ? REACH_NOTES.on : REACH_NOTES.off}
      quiet={settings.quiet}
      onQuiet={(on) => deps.dispatch({ type: "quiet", on })}
      onBack={onBack}
    />
  );
}
