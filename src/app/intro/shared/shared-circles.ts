// Circles that live on the server, so everyone in them sees the same one (docs/specs/shared-circles.md).
// Plain TypeScript: no React or browser APIs, for the mobile app too.

import type { CircleGroup, Friend, FriendLook } from "@/components/home/types";
import { circleLogoSvg, type LogoStyle } from "@/components/onboarding/circle-logo";
import { GROUP_COLORS, groupPalette, isColorId } from "../colors/palette";
import { conversationId, ME, type ChatMessage } from "../messages/conversations";

export type SharedCircle = {
  id: string;
  name: string;
  role: "owner" | "member";
  colorId: string | null;
  logo: LogoStyle | null;
  createdAt: string;
  joinedAt: string;
  /** Everyone in it, in the order they joined; `you` is the signed-in person. */
  members: readonly { id: string; displayName: string; you: boolean }[];
};

export type SharedMessage = { id: string; groupId: string; senderId: string; mine: boolean; text: string; createdAt: string };

/** A photo sent to a circle, as text about it; the image is fetched apart (`CirclesApi.image`). */
export type SharedPhoto = { id: string; groupId: string; senderId: string; mine: boolean; caption: string; takenAt: string; fileDated: boolean; createdAt: string };
export type OutgoingPhoto = { id: string; caption: string; takenAt: number; fileDated: boolean; /** Hidden from you until someone replies (MSG-4). */ sealed: boolean; image: Blob };

/** A photo reaction, on a message or a photo (docs/specs/reactions.md). */
export type SharedReaction = { id: string; targetId: string; userId: string; mine: boolean; classicId: string | null; caught: boolean };
export type SharedClassic = { id: string; groupId: string };
export type SharedNews = { messages: SharedMessage[]; photos: SharedPhoto[]; reactions: SharedReaction[]; classics: SharedClassic[] };
export type ReactionTarget = { kind: "message" | "photo"; id: string };
export type ReactWith = { classicId: string } | { image: Blob; caught: boolean };
/** Everything the server keeps an image of. */
export type SharedImage = { kind: "photo" | "reaction" | "classic"; id: string };

export type CircleLook = { name: string; colorId: string; logo: LogoStyle };

/** Why a call failed. `gone`: not there, or not yours to see. `alone`: nobody else is in the circle. `offline`: worth trying again. */
export type SharedProblem = "gone" | "full" | "alone" | "slow-down" | "refused" | "offline";
export class SharedError extends Error {
  constructor(readonly problem: SharedProblem) {
    super(problem);
    this.name = "SharedError";
  }
}
export const problemOf = (e: unknown): SharedProblem => (e instanceof SharedError ? e.problem : "offline");

/** The server, as the app uses it. Every call rejects with a SharedError. */
export interface CirclesApi {
  circles(): Promise<SharedCircle[]>;
  messages(): Promise<SharedNews>;
  setName(name: string): Promise<void>;
  create(look: CircleLook): Promise<{ id: string }>;
  update(circleId: string, change: Partial<CircleLook>): Promise<void>;
  /** A new invite's token (owner only). */
  invite(circleId: string): Promise<string>;
  join(token: string): Promise<{ circleId: string; name: string; joined: boolean }>;
  /** Safe to repeat with the same id (CHAT-3). */
  send(circleId: string, message: { id: string; text: string }): Promise<void>;
  /** Safe to repeat with the same id (PHOTO-7). */
  sendPhoto(circleId: string, photo: OutgoingPhoto): Promise<void>;
  image(of: SharedImage): Promise<Blob>;
  /** Replaces your last one on the same message, so it's safe to repeat (RX-4). */
  react(circleId: string, on: ReactionTarget, using: ReactWith): Promise<void>;
  takeBack(reactionId: string): Promise<void>;
  addClassic(circleId: string, image: Blob): Promise<void>;
  removeClassic(classicId: string): Promise<void>;
}

/** Who's signed in. The app never sees how (SHARE-1). */
export type Account = { status: "loading" | "out" } | { status: "in"; userId: string };
export type SharedService = { account: Account; signIn: () => void; api: CirclesApi; origin: string };

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** A server invite, as opposed to an old link that carries the circle itself (ONB-19). */
export const isInviteToken = (v: string): boolean => TOKEN.test(v);
export const inviteLinkFor = (origin: string, token: string) => `${origin}/intro?invite=${token}`;

/** Drawn faces for people who have no photo yet; the same person always gets the same one. */
const LOOKS: readonly FriendLook[] = [
  { skin: "#EDB98F", hair: "#6B3F23", shirt: "#2B3350", bg: "#CFE0F4", ring: "#3F9AD8" },
  { skin: "#B9825A", hair: "#1F1A1A", shirt: "#C8432B", bg: "#F8CFC2", ring: "#C8432B" },
  { skin: "#F1C7A0", hair: "#C98A3C", shirt: "#4F8A3C", bg: "#D5E9C6", ring: "#4F8A3C" },
  { skin: "#8D5A3B", hair: "#1F1A1A", shirt: "#4F8F8B", bg: "#CFE6E2", ring: "#4F8F8B" },
  { skin: "#F1C7A0", hair: "#B8562E", shirt: "#7A4E8C", bg: "#E6D8F2", ring: "#7A4E8C" },
];
const lookOf = (id: string) => LOOKS[[...id].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 7) % LOOKS.length];

/** A shared circle as every screen draws groups. Its logo is drawn from its style, so everyone sees the same one. */
export function sharedGroup(c: SharedCircle): CircleGroup {
  const colorId = c.colorId && isColorId(c.colorId) ? c.colorId : GROUP_COLORS[0].id;
  const palette = groupPalette(colorId, 0);
  const svg = circleLogoSvg(c.logo ?? "crest", c.name, palette.canopy, new Date(c.createdAt).getFullYear());
  return {
    id: c.id,
    name: c.name,
    colorId,
    palette,
    joinedAt: Date.parse(c.joinedAt),
    closest: true,
    logo: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    members: c.members.filter((m) => !m.you).map((m) => m.id),
    friendCount: c.members.length,
    memories: [
      { id: `${c.id}-1`, caption: "" },
      { id: `${c.id}-2`, caption: "" },
      { id: `${c.id}-3`, caption: "" },
    ],
    lastMemory: c.role === "owner" ? "you started it" : `${c.members.find((m) => !m.you)?.displayName ?? "A friend"} saved you a spot`,
  };
}

/** Everyone else in your shared circles, once each, for their names and faces. */
export function sharedPeople(circles: readonly SharedCircle[]): Friend[] {
  const people = new Map<string, Friend>();
  for (const m of circles.flatMap((c) => c.members)) if (!m.you) people.set(m.id, { id: m.id, name: m.displayName, closest: false, look: lookOf(m.id) });
  return [...people.values()];
}

/** Circles gifts can go to: not shared ones, which they can't reach yet (SHARE-10). */
export const giftGroups = <G extends { id: string }>(groups: readonly G[], shared: readonly { id: string }[]): G[] => groups.filter((g) => !shared.some((x) => x.id === g.id));
/** Circles a photo really gets to: with accounts on, only those with someone else in them (SHARE-11). */
export const photoGroups = <G extends { members: readonly string[] }>(groups: readonly G[], accounts: boolean): G[] => groups.filter((g) => !accounts || g.members.length > 0);

/** A shared image's id wherever the app keeps photo ids, so it's never mistaken for one on this device. */
const PREFIX = { photo: "shared:", reaction: "reaction:", classic: "classic:" } as const;
export const sharedPhotoId = (id: string) => PREFIX.photo + id;
export const classicPhotoId = (id: string) => PREFIX.classic + id;
export const reactionPhotoId = (r: Pick<SharedReaction, "id" | "classicId">) => (r.classicId ? classicPhotoId(r.classicId) : PREFIX.reaction + r.id);
export const sharedImageOf = (photoId: string): SharedImage | undefined => {
  for (const kind of ["photo", "reaction", "classic"] as const) if (photoId.startsWith(PREFIX[kind])) return { kind, id: photoId.slice(PREFIX[kind].length) };
};

export const sharedChat = (messages: readonly SharedMessage[], photos: readonly SharedPhoto[] = []): { conversationId: string; message: ChatMessage }[] => {
  const base = (m: SharedMessage | SharedPhoto) => ({ id: m.id, from: m.mine ? ME : m.senderId, at: Date.parse(m.createdAt) });
  return [
    ...messages.map((m) => ({ conversationId: conversationId("group", m.groupId), message: { ...base(m), kind: "text" as const, text: m.text } })),
    ...photos.map((p) => ({
      conversationId: conversationId("group", p.groupId),
      message: { ...base(p), kind: "memory" as const, photoId: sharedPhotoId(p.id), takenAt: Date.parse(p.takenAt), note: p.caption, ...(p.fileDated ? { fileDated: true as const } : {}) },
    })),
  ];
};
