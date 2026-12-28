import { SharedError, type CirclesApi, type SharedCircle, type SharedClassic, type SharedMessage, type SharedPhoto, type SharedReaction } from "@/app/intro/shared/shared-circles";

let made = 0;
export const TOKEN = "B".repeat(43);
/** One server, seen by whoever `as(user)` is. */
export function fakeServer() {
  const names: Record<string, string> = {};
  const circles: { id: string; name: string; colorId: string; logo: SharedCircle["logo"]; members: string[] }[] = [];
  const messages: Omit<SharedMessage, "mine">[] = [];
  const photos: (Omit<SharedPhoto, "mine"> & { sealed: boolean; image: Blob })[] = [];
  const reactions: (Omit<SharedReaction, "mine"> & { on: string; image?: Blob })[] = [];
  const classics: (SharedClassic & { image: Blob })[] = [];
  const state = { offline: false };
  const as = (user: string): CirclesApi => {
    const up = <T,>(v: () => T) => async () => {
      if (state.offline) throw new SharedError("offline");
      return v();
    };
    const mine = () => circles.filter((c) => c.members.includes(user));
    return {
      circles: up(() =>
        mine().map((c) => ({
          ...c,
          role: c.members[0] === user ? ("owner" as const) : ("member" as const),
          createdAt: "2026-11-01T12:00:00.000Z",
          joinedAt: "2026-11-01T12:00:00.000Z",
          members: c.members.map((id) => ({ id, displayName: names[id] ?? "Someone", you: id === user })),
        })),
      ),
      messages: up(() => ({
        messages: messages.filter((m) => mine().some((c) => c.id === m.groupId)).map((m) => ({ ...m, mine: m.senderId === user })),
        photos: photos.filter((p) => mine().some((c) => c.id === p.groupId) && (p.senderId !== user || !p.sealed)).map((p) => ({ ...p, mine: p.senderId === user })),
        reactions: reactions.map((r) => ({ id: r.id, targetId: r.targetId, userId: r.userId, classicId: r.classicId, caught: r.caught, mine: r.userId === user })),
        classics: classics.map(({ id, groupId }) => ({ id, groupId })),
      })),
      sendPhoto: (groupId, p) =>
        up(() => void photos.push({ id: p.id, caption: p.caption, fileDated: p.fileDated, sealed: p.sealed, image: p.image, groupId, senderId: user, takenAt: new Date(p.takenAt).toISOString(), createdAt: new Date().toISOString() }))(),
      image: ({ kind, id }) => up(() => (kind === "photo" ? photos : kind === "classic" ? classics : reactions).find((p) => p.id === id)!.image!)(),
      react: (_, on, using) =>
        up(() => {
          const old = reactions.findIndex((r) => r.userId === user && r.targetId === on.id);
          if (old >= 0) reactions.splice(old, 1);
          reactions.push({ id: `r${++made}`, targetId: on.id, on: on.kind, userId: user, ...("classicId" in using ? { classicId: using.classicId, caught: false } : { classicId: null, ...using }) });
        })(),
      takeBack: (id) => up(() => void reactions.splice(reactions.findIndex((r) => r.id === id), 1))(),
      addClassic: (groupId, image) => up(() => void classics.push({ id: `c${++made}`, groupId, image }))(),
      removeClassic: (id) => up(() => void classics.splice(classics.findIndex((c) => c.id === id), 1))(),
      setName: (name) => up(() => void (names[user] = name))(),
      create: (look) =>
        up(() => {
          circles.push({ id: `g${circles.length + 1}`, ...look, members: [user] });
          return { id: `g${circles.length}` };
        })(),
      update: (id, change) => up(() => void Object.assign(circles.find((c) => c.id === id)!, change))(),
      invite: () => up(() => TOKEN)(),
      join: (token) =>
        up(() => {
          if (token !== TOKEN) throw new SharedError("gone");
          const c = circles[0];
          const joined = !c.members.includes(user);
          if (joined) c.members.push(user);
          return { circleId: c.id, name: c.name, joined };
        })(),
      send: (groupId, m) =>
        up(() => {
          photos.forEach((p) => p.groupId === groupId && p.senderId !== user && (p.sealed = false));
          if (!messages.some((x) => x.id === m.id)) messages.push({ ...m, groupId, senderId: user, createdAt: new Date().toISOString() });
        })(),
    };
  };
  return { as, circles, messages, photos, reactions, classics, names, state };
}
