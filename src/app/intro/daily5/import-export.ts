// Bringing an export's photos into My photos (docs/specs/photo-sources.md, SRC-5, SRC-7), one at a time.

import type { SourceId } from "@/components/daily5/types";
import { downscale } from "../photo-file";
import { seededShuffle } from "../seeded";
import { readExport } from "./export-photos";
import type { ImportProgress } from "./import-photos";
import type { PhotoStore } from "./photo-store";

/** Most photos brought in at once: about a year of Daily 5, without filling the phone. Adding the files again brings more. */
export const PER_IMPORT = 1000;

export type ExportResult = { added: number; duplicates: number; undated: number; unreadable: number; videos: number; broken: number; /** Not looked at yet. */ left: number; /** The device ran out of room. */ full: boolean };

type Options = { decode?: (f: File) => Promise<Blob>; exif?: (f: File) => Promise<number | undefined>; onProgress?: (p: ImportProgress) => void; limit?: number; /** Decides which photos come in when there are more than `limit`. */ seed?: string };

export async function importExport(files: readonly File[], source: SourceId, store: PhotoStore, { decode = downscale, exif, onProgress, limit = PER_IMPORT, seed = crypto.randomUUID() }: Options = {}): Promise<ExportResult> {
  const { photos, videos, broken } = await readExport(files, exif);
  const result: ExportResult = { added: 0, duplicates: 0, undated: 0, unreadable: 0, videos, broken, left: 0, full: false };
  const queue = seededShuffle(photos, seed);
  while (queue.length && result.added < limit) {
    onProgress?.({ done: result.added, total: Math.min(limit, result.added + queue.length) });
    const p = queue.pop()!;
    if (await store.has("mine", p.key)) {
      result.duplicates++;
      continue;
    }
    try {
      const file = await p.read();
      const takenAt = await p.takenAt(file);
      if (takenAt === undefined) {
        result.undated++;
        continue;
      }
      await store.add({ pool: "mine", source, fileKey: p.key, takenAt, image: await decode(file) });
      result.added++;
    } catch (e) {
      if ((e as { name?: string } | null)?.name === "QuotaExceededError") {
        result.full = true;
        break;
      }
      result.unreadable++;
    }
  }
  result.left = queue.length;
  return result;
}

const n = (count: number, one: string, many: string) => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

/** What happened, in plain words (SRC-7). */
export function exportNote(r: ExportResult, source: SourceId): string {
  const found = r.added + r.duplicates + r.undated + r.unreadable + r.left;
  const lines: string[] = [];
  if (r.added) lines.push(`${n(r.added, "photo", "photos")} added. They’ll turn up in your Daily 5 over the coming days.`);
  else if (r.full) lines.push("This device is out of room, so nothing was added.");
  else if (r.duplicates && !r.undated && !r.unreadable) lines.push("You already have all of these.");
  else if (r.undated && (source === "facebook" || source === "instagram")) lines.push("The photos are there, but not when they were taken. Ask for the export again and choose JSON as the format.");
  else if (!found && !r.broken) lines.push(source === "snapchat" ? "There are no photos in there. Ask Snapchat again, with “Export your Memories” turned on." : "There are no photos in there. Add the zip files just as they came, all of them at once.");
  if (r.full && r.added) lines.push("This device ran out of room, so we stopped there.");
  else if (r.left) lines.push(`There are ${r.left.toLocaleString("en-US")} more. Add the same files again any time to bring in more.`);
  if (r.broken) lines.push(`${n(r.broken, "file", "files")} couldn’t be opened. It may not have finished downloading, so try downloading it again.`);
  if (r.undated && !lines[0]?.includes("JSON")) lines.push(`${n(r.undated, "photo", "photos")} left out: nothing says when ${r.undated === 1 ? "it was" : "they were"} taken.`);
  if (r.unreadable) lines.push(`${n(r.unreadable, "photo", "photos")} couldn’t be read on this device.`);
  if (r.videos) lines.push(`${n(r.videos, "video", "videos")} left out. Daily 5 is only photos for now.`);
  return lines.join(" ");
}
