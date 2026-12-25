import { purgePhotos } from "../photos";
import { addClassic, MAX_REACTION_BYTES, react, readClassic, readReaction, removeClassic, takeBack } from "../reactions";
import { handle, HttpError, json, NO_STORE } from "./kit";
import { badPhoto, imageResponse, orBadPhoto, readImageForm, type PhotoDeps } from "./photos";
import { reactionFields } from "./schemas";

const FORM = "multipart/form-data";
const done = () => new Response(null, { status: 204, headers: NO_STORE });
const bytesOf = async (photo: Blob) => new Uint8Array(await photo.arrayBuffer());

/** POST /api/groups/[id]/reactions (API-31). A form: what it's on, and a picture or a classic. */
export function reactHandler(req: Request, groupId: string, deps: PhotoDeps): Promise<Response> {
  return handle(
    req,
    deps,
    async ({ req, db, userId }) => {
      const { form, photo } = await readImageForm(req, MAX_REACTION_BYTES);
      const fields = reactionFields.safeParse(Object.fromEntries(["on", "targetId", "classicId", "caught"].map((k) => [k, form.get(k) ?? undefined])));
      if (!fields.success) throw new HttpError(400, "invalid_request", [...new Set(fields.error.issues.map((i) => i.path.join(".")))]);
      const { on, targetId, classicId, caught = false } = fields.data;
      // One or the other.
      if (!photo === !classicId) throw badPhoto();
      const made = await orBadPhoto(react(db, deps.photos, userId, { groupId, on: { kind: on, id: targetId }, ...(photo ? { image: await bytesOf(photo), caught } : { classicId: classicId! }) }));
      // Tidying up never fails a reaction.
      await purgePhotos(db, deps.photos).catch((e) => console.error(`photo cleanup: ${e instanceof Error ? e.name : "error"}`));
      return json(made, 201);
    },
    FORM,
  );
}

/** DELETE /api/reactions/[id] (API-32) */
export function takeBackHandler(req: Request, id: string, deps: PhotoDeps): Promise<Response> {
  return handle(req, deps, async ({ db, userId }) => {
    await takeBack(db, deps.photos, userId, id);
    return done();
  });
}

/** GET /api/reactions/[id]/photo (API-33) */
export function readReactionHandler(req: Request, id: string, deps: PhotoDeps): Promise<Response> {
  return handle(req, deps, async ({ db, userId }) => imageResponse(await readReaction(db, deps.photos, userId, id)));
}

/** POST /api/groups/[id]/classics (API-34). A form with `photo`. */
export function addClassicHandler(req: Request, groupId: string, deps: PhotoDeps): Promise<Response> {
  return handle(
    req,
    deps,
    async ({ req, db, userId }) => {
      const { photo } = await readImageForm(req, MAX_REACTION_BYTES);
      if (!photo) throw badPhoto();
      return json(await orBadPhoto(addClassic(db, deps.photos, userId, groupId, await bytesOf(photo))), 201);
    },
    FORM,
  );
}

/** DELETE /api/classics/[id] (API-35) */
export function removeClassicHandler(req: Request, id: string, deps: PhotoDeps): Promise<Response> {
  return handle(req, deps, async ({ db, userId }) => {
    await removeClassic(db, deps.photos, userId, id);
    return done();
  });
}

/** GET /api/classics/[id]/photo (API-36) */
export function readClassicHandler(req: Request, id: string, deps: PhotoDeps): Promise<Response> {
  return handle(req, deps, async ({ db, userId }) => imageResponse(await readClassic(db, deps.photos, userId, id)));
}
