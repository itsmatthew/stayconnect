import { MAX_PHOTO_BYTES, BadPhotoError, purgePhotos, readPhoto, sendPhoto, type PhotoStorage } from "../photos";
import { handle, HttpError, json, NO_STORE, type Deps } from "./kit";
import { sendPhotoFields } from "./schemas";

export interface PhotoDeps extends Deps {
  photos: PhotoStorage;
}

/** Room for the fields around the photo. */
const MAX_BODY_BYTES = MAX_PHOTO_BYTES + 64 * 1024;

/** POST /api/groups/[id]/photos (API-29). A form: the photo and what's said about it. Safe to repeat with the same id. */
export function sendPhotoHandler(req: Request, groupId: string, deps: PhotoDeps): Promise<Response> {
  return handle(
    req,
    deps,
    async ({ req, db, userId }) => {
      if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) throw new HttpError(413, "too_large");
      const form = await req.formData().catch(() => {
        throw new HttpError(400, "invalid_request", ["body"]);
      });
      const photo = form.get("photo");
      if (!(photo instanceof Blob) || photo.size === 0) throw new HttpError(400, "invalid_request", ["photo"]);
      if (photo.size > MAX_PHOTO_BYTES) throw new HttpError(413, "too_large");
      const fields = sendPhotoFields.safeParse(Object.fromEntries(["id", "caption", "takenAt", "fileDated", "sealed"].map((k) => [k, form.get(k) ?? undefined])));
      if (!fields.success) throw new HttpError(400, "invalid_request", [...new Set(fields.error.issues.map((i) => i.path.join(".")))]);
      let sent;
      try {
        sent = await sendPhoto(db, deps.photos, userId, { ...fields.data, groupId, image: new Uint8Array(await photo.arrayBuffer()) });
      } catch (e) {
        if (e instanceof BadPhotoError) throw new HttpError(400, "invalid_request", ["photo"]);
        throw e;
      }
      // Tidying up after old photos never fails a send.
      await purgePhotos(db, deps.photos).catch((e) => console.error(`photo cleanup: ${e instanceof Error ? e.name : "error"}`));
      return json(sent, 201);
    },
    "multipart/form-data",
  );
}

/** GET /api/memories/[id]/photo (API-30) */
export function readPhotoHandler(req: Request, id: string, deps: PhotoDeps): Promise<Response> {
  return handle(req, deps, async ({ db, userId }) => new Response(await readPhoto(db, deps.photos, userId, id), { headers: { ...NO_STORE, "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff" } }));
}
