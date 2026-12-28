// "Your faces": photos of you to react with, kept only in this browser, apart for each account (docs/specs/reactions.md, RX-13).

import { done, request } from "../idb";

export type SavedFace = { id: string; caught: boolean; at: number; image: Blob };
export interface FaceStore {
  /** Newest first. */
  all(): Promise<SavedFace[]>;
  add(face: SavedFace): Promise<void>;
  remove(id: string): Promise<void>;
  close(): void;
}

/** Three rows in the tray, with "+"; the oldest make room. */
export const FACES_KEPT = 11;
const FACES = "faces";

export async function openFaceStore(userId: string): Promise<FaceStore> {
  const open = indexedDB.open(`nowandthen-faces:${userId}`, 1);
  open.onupgradeneeded = () => void open.result.createObjectStore(FACES, { keyPath: "id" });
  const db = await request(open);
  const all = async () => (await request<SavedFace[]>(db.transaction(FACES, "readonly").objectStore(FACES).getAll())).sort((a, b) => b.at - a.at);
  const write = (fn: (s: IDBObjectStore) => void) => {
    const tx = db.transaction(FACES, "readwrite");
    fn(tx.objectStore(FACES));
    return done(tx);
  };
  return {
    all,
    async add(face) {
      const old = (await all()).slice(FACES_KEPT - 1);
      await write((s) => {
        s.put(face);
        for (const f of old) s.delete(f.id);
      });
    },
    remove: (id) => write((s) => s.delete(id)),
    close: () => db.close(),
  };
}
