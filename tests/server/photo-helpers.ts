import type { PhotoStorage } from "../../src/server/photos";

/** Storage in memory. */
export function memoryPhotos() {
  const held = new Map<string, Uint8Array>();
  const storage: PhotoStorage = {
    put: async (key, image) => void held.set(key, image),
    get: async (key) => (held.has(key) ? (new Response(held.get(key)!.slice()).body as ReadableStream<Uint8Array>) : null),
    remove: async (keys) => keys.forEach((k) => held.delete(k)),
  };
  return { held, storage };
}

const segment = (marker: number, text: string) => {
  const body = new TextEncoder().encode(text);
  return [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
};
/** The parts of a JPEG that matter here: a header, whatever `extra` is written about it, and a picture. */
export const jpeg = (extra: number[] = []) => new Uint8Array([0xff, 0xd8, ...segment(0xe0, "JFIF"), ...extra, ...segment(0xdb, "table"), ...segment(0xda, "scan"), 1, 2, 0xff, 0x00, 3, 0xff, 0xd9]);
export const about = [...segment(0xe1, "Exif GPS 40.7128"), ...segment(0xed, "Photoshop city"), ...segment(0xfe, "comment by Jo")];
