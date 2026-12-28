import { MAX_PHOTO_BYTES, BadPhotoError, purgePhotos, readPhoto, sendPhoto, type PhotoStorage } from "../photos";
import { handle, HttpError, json, NO_STORE, type Deps } from "./kit";
import { sendPhotoFields } from "./schemas";

export interface PhotoDeps extends Deps {
  photos: PhotoStorage;
}

/** Room for the fields around the photo. */
const FIELDS_BYTES = 64 * 1024;

/** An upload's form with its one image, `photo`; refused unread if it says it's too big. */
export async function readImageForm(req: Request, maxBytes: number): Promise<{ form: FormData; photo: Blob | null }> {
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes + FIELDS_BYTES) throw new HttpError(413, "too_large");
  const form = await req.formData().catch(() => {
    throw new HttpError(400, "invalid_request", ["body"]);
  });
  const photo = form.get("photo");
  if (photo === null) return { form, photo };
  if (!(photo instanceof Blob) || photo.size === 0) throw new HttpError(400, "invalid_request", ["photo"]);
  if (photo.size > maxBytes) throw new HttpError(413, "too_large");
  return { form, photo };
}
export const badPhoto = () => new HttpError(400, "invalid_request", ["photo"]);
/** A file that isn't a picture is the sender's mistake, not ours. */
export const orBadPhoto = <T>(work: Promise<T>): Promise<T> =>
  work.catch((e) => {
    throw e instanceof BadPhotoError ? badPhoto() : e;
  });
/** An image, never cached and never read as anything else. */
export const imageResponse = (image: ReadableStream<Uint8Array>) => new Response(image, { headers: { ...NO_STORE, "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff" } });

/** POST /api/groups/[id]/photos (API-29). A form: the photo and what's said about it. Safe to repeat with the same id. */
export function sendPhotoHandler(req: Request, groupId: string, deps: PhotoDeps): Promise<Response> {
  return handle(
    req,
    deps,
    async ({ req, db, userId }) => {
      const { form, photo } = await readImageForm(req, MAX_PHOTO_BYTES);
      if (!photo) throw badPhoto();
      const fields = sendPhotoFields.safeParse(Object.fromEntries(["id", "caption", "takenAt", "fileDated", "sealed"].map((k) => [k, form.get(k) ?? undefined])));
      if (!fields.success) throw new HttpError(400, "invalid_request", [...new Set(fields.error.issues.map((i) => i.path.join(".")))]);
      const sent = await orBadPhoto(sendPhoto(db, deps.photos, userId, { ...fields.data, groupId, image: new Uint8Array(await photo.arrayBuffer()) }));
      // Tidying up after old photos never fails a send.
      await purgePhotos(db, deps.photos).catch((e) => console.error(`photo cleanup: ${e instanceof Error ? e.name : "error"}`));
      return json(sent, 201);
    },
    "multipart/form-data",
  );
}

/** GET /api/memories/[id]/photo (API-30) */
export function readPhotoHandler(req: Request, id: string, deps: PhotoDeps): Promise<Response> {
  return handle(req, deps, async ({ db, userId }) => imageResponse(await readPhoto(db, deps.photos, userId, id)));
}
