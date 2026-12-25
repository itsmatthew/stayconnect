import { listMessages, sendMessage, type Message } from "../messages";
import { listPhotos } from "../photos";
import { listClassics, reactionsOn } from "../reactions";
import { handle, json, parseBody, type Deps } from "./kit";
import { sendMessageBody } from "./schemas";

const view = (m: Message, userId: string) => ({ id: m.id, groupId: m.groupId, senderId: m.senderId, mine: m.senderId === userId, text: m.text, createdAt: m.createdAt });

/** POST /api/groups/[id]/messages (API-27). Safe to repeat with the same id. */
export function sendMessageHandler(req: Request, groupId: string, deps: Deps): Promise<Response> {
  return handle(req, deps, async ({ req, db, userId }) => {
    const { id, text } = await parseBody(req, sendMessageBody);
    return json(view(await sendMessage(db, userId, { id, groupId, text }), userId), 201);
  });
}

/** GET /api/messages (API-28): text, photos, the reactions on them and the classics, for every circle at once. */
export function listMessagesHandler(req: Request, deps: Deps): Promise<Response> {
  return handle(req, deps, async ({ db, userId }) => {
    const [messages, photos, classics] = await Promise.all([listMessages(db, userId), listPhotos(db, userId), listClassics(db, userId)]);
    // Only on what this person was just allowed to see (RX-3).
    const reactions = await reactionsOn(db, [...messages, ...photos].map((m) => m.id));
    return json({
      messages: messages.map((m) => view(m, userId)),
      photos: photos.map((p) => ({ ...p, mine: p.senderId === userId })),
      reactions: reactions.map((r) => ({ id: r.id, targetId: r.targetId, userId: r.userId, mine: r.userId === userId, classicId: r.classicId, caught: r.caught })),
      classics,
    });
  });
}
