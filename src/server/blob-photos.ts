import { del, get, put } from "@vercel/blob";
import type { PhotoStorage } from "./photos";

/** Vercel Blob, private (ADR 0001 decision 4). The only file that touches it; the store's settings come from the environment. */
export const blobPhotos: PhotoStorage = {
  put: async (key, image) => void (await put(key, new Blob([image]), { access: "private", contentType: "image/jpeg", addRandomSuffix: false })),
  get: async (key) => (await get(key, { access: "private" }))?.stream ?? null,
  remove: (keys) => del(keys),
};
