// @vitest-environment node
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { googleRecords, readExport, snapDate } from "@/app/intro/daily5/export-photos";
import { exportNote, importExport } from "@/app/intro/daily5/import-export";
import { openPhotoStore, type PhotoStore } from "@/app/intro/daily5/photo-store";
import { zipEntries } from "@/app/intro/daily5/zip";
import { makeZip } from "./make-zip";

// Reading what Snapchat, Google, Facebook and Instagram hand you (docs/specs/photo-sources.md, SRC-4 to SRC-7).

const noExif = async () => undefined;
const at = (iso: string) => Date.parse(iso);
const dates = async (files: File[], exif = noExif as (f: File) => Promise<number | undefined>) => {
  const { photos } = await readExport(files, exif);
  return Object.fromEntries(await Promise.all(photos.map(async (p) => {
    const f = await p.read();
    return [f.name, await p.takenAt(f)] as const;
  })));
};

describe("zipEntries (SRC-4)", () => {
  it.each([false, true])("reads stored and compressed files (zip64: %s)", async (zip64) => {
    const entries = await zipEntries(makeZip([{ path: "a/one.jpg", data: "one" }, { path: "a/", data: "" }, { path: "é.json", data: "two".repeat(100), deflate: true }], "x.zip", { zip64 }));
    expect(entries.map((e) => [e.path, e.size])).toEqual([["a/one.jpg", 3], ["é.json", 300]]);
    expect(await (await entries[1].read()).text()).toBe("two".repeat(100));
  });

  it("refuses something that isn't a zip, or was cut off", async () => {
    await expect(zipEntries(new Blob(["<html>expired</html>"]))).rejects.toThrow();
    const whole = makeZip([{ path: "a.jpg", data: "x".repeat(500) }]);
    await expect(zipEntries(whole.slice(0, 400))).rejects.toThrow();
  });
});

describe("dates (SRC-6)", () => {
  it("Snapchat: the day in the file's name; captions, videos and chat photos aren't photos", async () => {
    const zip = makeZip([
      { path: "memories/2019-06-01_ab-main.jpg", data: "1" },
      { path: "memories/2019-06-01_ab-overlay.png", data: "2" },
      { path: "memories/2019-06-02_cd-main.mp4", data: "3" },
      { path: "chat_media/2019-06-03_ef-main.jpg", data: "4" },
    ]);
    expect(await dates([zip])).toEqual({ "2019-06-01_ab-main.jpg": new Date(2019, 5, 1, 12).getTime() });
    expect((await readExport([zip], noExif)).videos).toBe(1);
    expect(snapDate("IMG_1.jpg")).toBeUndefined();
  });

  it("Google: the photo's own record, even in another part, with cut-off and numbered names", async () => {
    const taken = (iso: string) => JSON.stringify({ creationTime: { timestamp: "1700000000" }, photoTakenTime: { timestamp: String(at(iso) / 1000) } });
    const dir = "Takeout/Google Photos/Photos from 2018/";
    const long = "Screenshot_20180311-183022_WhatsApp.jpg";
    const parts = [
      makeZip([{ path: `${dir}IMG_1.JPG`, data: "a" }, { path: `${dir}IMG_1(1).JPG`, data: "bb" }, { path: `${dir}IMG_1-edited.JPG`, data: "ccc" }, { path: `${dir}${long}`, data: "d" }], "1.zip"),
      makeZip([
        { path: `${dir}IMG_1.JPG.supplemental-metadata.json`, data: taken("2018-03-01T10:00:00Z") },
        { path: `${dir}IMG_1.JPG.supplemental-metadata(1).json`, data: taken("2018-04-01T10:00:00Z") },
        { path: `${dir}${long}.supple.json`, data: taken("2018-03-11T18:30:00Z") },
      ], "2.zip"),
    ];
    expect(await dates(parts)).toEqual({ "IMG_1.JPG": at("2018-03-01T10:00:00Z"), "IMG_1(1).JPG": at("2018-04-01T10:00:00Z"), "IMG_1-edited.JPG": at("2018-03-01T10:00:00Z"), [long]: at("2018-03-11T18:30:00Z") });
    expect(googleRecords("IMG_2.jpg")).toContain("IMG_2.jpg.json");
  });

  it("Facebook and Instagram: the date in their lists; photos from messages are never read", async () => {
    const list = [{ media: [{ uri: "media/posts/201906/a.jpg", creation_timestamp: at("2019-06-05T00:00:00Z") / 1000 }] }];
    const zip = makeZip([
      { path: "me/media/posts/201906/a.jpg", data: "a" },
      { path: "me/your_instagram_activity/media/posts_1.json", data: JSON.stringify(list), deflate: true },
      { path: "me/your_instagram_activity/messages/inbox/x/b.jpg", data: "b" },
    ]);
    expect(await dates([zip])).toEqual({ "a.jpg": at("2019-06-05T00:00:00Z") });
  });

  it("falls back to EXIF, and takes an unzipped folder", async () => {
    const f = new File(["x"], "scan.jpg", { type: "image/jpeg" });
    expect(await dates([f], async () => 5)).toEqual({ "scan.jpg": 5 });
  });
});

describe("importExport (SRC-5, SRC-7)", () => {
  let store: PhotoStore;
  let n = 0;
  beforeEach(async () => void (store = await openPhotoStore(`export-${++n}`)));
  afterEach(() => store.close());
  const snaps = (count: number) => makeZip(Array.from({ length: count }, (_, i) => ({ path: `memories/2019-06-01_${i}-main.jpg`, data: `photo ${i}` })));
  const opts = { decode: async (f: File) => f, exif: noExif };

  it("adds up to the limit to My photos, and more the next time, never twice", async () => {
    const first = await importExport([snaps(5)], "snapchat", store, { ...opts, limit: 3 });
    expect(first).toMatchObject({ added: 3, left: 2 });
    expect(await importExport([snaps(5)], "snapchat", store, { ...opts, limit: 3 })).toMatchObject({ added: 2, left: 0 });
    const all = await store.list();
    expect(all).toHaveLength(5);
    expect(all.every((p) => p.pool === "mine" && p.source === "snapchat" && !p.fileDated)).toBe(true);
    const again = await importExport([snaps(5)], "snapchat", store, opts);
    expect(exportNote(again, "snapchat")).toBe("You already have all of these.");
  });

  it("leaves out photos with no date, and never uses the export's own date", async () => {
    const r = await importExport([makeZip([{ path: "media/a.jpg", data: "a" }])], "instagram", store, opts);
    expect(r).toMatchObject({ added: 0, undated: 1 });
    expect(exportNote(r, "instagram")).toContain("choose JSON");
  });

  it("stops when the device is full, and keeps what it had", async () => {
    let calls = 0;
    const full: PhotoStore = { ...store, add: async (p) => (++calls > 2 ? Promise.reject(new DOMException("full", "QuotaExceededError")) : store.add(p)) };
    const r = await importExport([snaps(5)], "snapchat", full, opts);
    expect(r).toMatchObject({ added: 2, full: true });
    expect(exportNote(r, "snapchat")).toBe("2 photos added. They’ll turn up in your Daily 5 over the coming days. This device ran out of room, so we stopped there.");
  });

  it("says plainly when a file is broken, or has no photos", async () => {
    const broken = await importExport([new File(["nope"], "a.zip")], "google", store, opts);
    expect(exportNote(broken, "google")).toBe("1 file couldn’t be opened. It may not have finished downloading, so try downloading it again.");
    const empty = await importExport([makeZip([{ path: "json/memories_history.json", data: "{}" }])], "snapchat", store, opts);
    expect(exportNote(empty, "snapchat")).toContain("“Export your Memories”");
  });
});
