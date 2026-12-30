// Finding the photos and their real dates in what Snapchat, Google, Facebook and Instagram hand you
// (docs/specs/photo-sources.md, SRC-4 to SRC-6). Each photo says when it was taken from the export's own records, else its
// EXIF. A zip's own file dates are the day the export was made, so they're never used: a photo with no real date is left out.
// TODO(re-evaluate when someone has a real export of each): layouts are from the services' help pages and other people's tools.

import { captureDate } from "../photo-file";
import { zipEntries, type ExportEntry } from "./zip";

export type ExportPhoto = { key: string; read(): Promise<File>; takenAt(file: File): Promise<number | undefined> };
export type ExportContents = { photos: ExportPhoto[]; videos: number; /** Zips that couldn't be opened. */ broken: number };

const IMAGE = /\.(jpe?g|png|heic|heif|webp)$/i;
const VIDEO = /\.(mp4|mov|m4v|avi|webm|3gp|mkv)$/i;
/** Hidden files, caption layers, deleted photos, and photos from chats, which other people may have sent. */
const LEAVE_OUT = /(^|\/)(\.|__MACOSX\/|messages\/|chat_media\/|trash\/|bin\/)|-overlay\.\w+$/i;
const SNAP = /^(\d{4})-(\d\d)-(\d\d)_.+-main\.\w+$/;
const TYPES: Record<string, string> = { png: "image/png", heic: "image/heic", heif: "image/heif", webp: "image/webp" };

const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const seconds = (n: unknown) => (Number.isFinite(Number(n)) && Number(n) !== 0 && n !== null ? Number(n) * 1000 : undefined);

/** Snapchat: "2019-06-01_‹id›-main.jpg". The name gives the day, not the time. */
export function snapDate(name: string): number | undefined {
  const m = SNAP.exec(name);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getTime() : undefined;
}

/** Google: the names a photo's record can have. Long ones are cut at 46 characters, and "(1)" moves to the end. */
export function googleRecords(name: string): string[] {
  const m = /^(.*?)(?:-edited)?(\(\d+\))?(\.\w+)$/.exec(name);
  if (!m) return [];
  const [, stem, n = "", ext] = m;
  const base = stem + ext;
  const long = `${base}.supplemental-metadata`;
  return [...new Set([`${long.slice(0, 46)}${n}`, `${long.slice(0, 46 - n.length)}${n}`, `${base.slice(0, 46)}${n}`, `${(stem + n + ext).slice(0, 46)}`])].map((r) => `${r}.json`);
}

type Json = { [k: string]: Json } | Json[] | string | number | boolean | null;

/** Facebook and Instagram: every picture their JSON lists, by where it is in the export, with its date. */
function metaDates(json: Json, into: Map<string, number>) {
  if (Array.isArray(json)) return json.forEach((j) => metaDates(j, into));
  if (!json || typeof json !== "object") return;
  if (typeof json.uri === "string" && IMAGE.test(json.uri)) {
    const at = seconds(json.creation_timestamp);
    if (at !== undefined) into.set(json.uri, at);
  }
  Object.values(json).forEach((j) => metaDates(j, into));
}

/** The date for a file whose path may start with the export's own folder name. */
function byEnding(dates: Map<string, number>, path: string): number | undefined {
  const parts = path.split("/");
  for (let i = 0; i < parts.length; i++) {
    const at = dates.get(parts.slice(i).join("/"));
    if (at !== undefined) return at;
  }
  return undefined;
}

/** Takes the zips as they came, every part at once, or the files of a folder that's already unzipped. */
export async function readExport(files: readonly File[], exif: (f: File) => Promise<number | undefined> = captureDate): Promise<ExportContents> {
  const entries: ExportEntry[] = [];
  let broken = 0;
  for (const f of files) {
    const path = f.webkitRelativePath || f.name;
    if (!/\.zip$/i.test(f.name)) entries.push({ path, size: f.size, read: async () => f });
    else {
      try {
        // One at a time: spreading a huge list into push() can overflow the stack.
        for (const e of await zipEntries(f)) entries.push(e);
      } catch {
        broken++;
      }
    }
  }

  const kept = entries.filter((e) => !LEAVE_OUT.test(e.path));
  const records = new Map<string, ExportEntry>();
  const listed = new Map<string, number>();
  for (const e of kept) {
    if (!/\.json$/i.test(e.path)) continue;
    records.set(e.path, e);
    // Google's are one per photo, so they're read only when that photo is brought in.
    if (/\.(jpe?g|png|heic|heif|webp)[.(]/i.test(nameOf(e.path)) || /\.suppl/i.test(e.path)) continue;
    const text = await e.read().then((b) => b.text(), () => "");
    if (text.includes('"creation_timestamp"')) {
      try {
        metaDates(JSON.parse(text) as Json, listed);
      } catch {
        // Not a list we can read: its photos may still have dates of their own.
      }
    }
  }

  const google = async (path: string) => {
    const folder = path.slice(0, path.lastIndexOf("/") + 1);
    for (const r of googleRecords(nameOf(path))) {
      const found = records.get(folder + r);
      if (!found) continue;
      try {
        return seconds((JSON.parse(await (await found.read()).text()) as { photoTakenTime?: { timestamp?: string } }).photoTakenTime?.timestamp);
      } catch {
        return undefined;
      }
    }
    return undefined;
  };

  const photos = kept.filter((e) => IMAGE.test(e.path)).map((e): ExportPhoto => {
    const name = nameOf(e.path);
    return {
      key: `export:${name}:${e.size}`,
      read: async () => new File([await e.read()], name, { type: TYPES[name.split(".").at(-1)!.toLowerCase()] ?? "image/jpeg" }),
      takenAt: async (file) => snapDate(name) ?? byEnding(listed, e.path) ?? (await google(e.path)) ?? (await exif(file)),
    };
  });
  return { photos, videos: kept.filter((e) => VIDEO.test(e.path)).length, broken };
}
