"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { localDateKey, needsNewPick, pickDaily, type PoolId } from "./daily-pick";
import { SOURCE_IDS } from "@/components/daily5/guides";
import type { SourceId, SourceView } from "@/components/daily5/types";
import { exportNote, importExport } from "./import-export";
import { importPhotos, type ImportProgress } from "./import-photos";
import type { PhotoStore, StoredPhoto } from "./photo-store";

export type DailyPhoto = { id: string; takenAt: number; fileDated?: true; src: string };
type PoolState = { count: number; progress?: ImportProgress; skipped: number };

export type Daily5State = {
  loading: boolean;
  dateKey: string;
  photos: DailyPhoto[];
  pools: Record<PoolId, PoolState>;
  sources: Record<SourceId, SourceView>;
};

/** Photos in each pool and from each export. Exports join My photos but are counted on their own (docs/specs/photo-sources.md). */
function tally(all: readonly StoredPhoto[]) {
  const pools: Record<PoolId, number> = { mine: 0, family: 0 };
  const sources = Object.fromEntries(SOURCE_IDS.map((id) => [id, 0])) as Record<SourceId, number>;
  for (const p of all) {
    if (p.source) sources[p.source]++;
    else pools[p.pool]++;
  }
  return { pools, sources };
}
const withCounts = (s: Record<SourceId, SourceView>, counts: Record<SourceId, number>) =>
  Object.fromEntries(SOURCE_IDS.map((id) => [id, { ...s[id], count: counts[id] }])) as Record<SourceId, SourceView>;

/**
 * Wires the pure Daily 5 rules to the photo store (docs/specs/daily5.md, D5-2/6–8):
 * re-shows the day's saved set or picks a new one, imports into pools, and turns stored images into URLs.
 * Each refresh and import goes through `track`, so the store's owner closes it only after their writes (cached face
 * results, the day's set, imported photos) have finished.
 */
export function useDaily5(
  store: PhotoStore | null,
  now: () => number,
  hasFace: (image: Blob) => Promise<boolean>,
  track: (work: Promise<void>) => Promise<void> = (work) => work,
  /** Decodes and downscales an added photo; the browser's own when not given. */
  decode?: (f: File) => Promise<Blob>,
) {
  const [state, setState] = useState<Daily5State>(() => ({
    loading: true,
    dateKey: localDateKey(new Date(now())),
    photos: [],
    pools: { mine: { count: 0, skipped: 0 }, family: { count: 0, skipped: 0 } },
    sources: withCounts({} as Record<SourceId, SourceView>, tally([]).sources),
  }));
  const urls = useRef<string[]>([]);
  const dayIds = useRef<string[] | undefined>(undefined);

  const load = useCallback(async () => {
    if (!store) return;
    const today = new Date(now());
    const dateKey = localDateKey(today);
    const all = await store.list();
    const byId = new Map(all.map((p) => [p.id, p]));

    let ids = await store.getDay(dateKey);
    if (needsNewPick(ids)) {
      const cachedHasFace = async (p: { id: string }) => {
        const known = byId.get(p.id)?.hasFace;
        if (known !== undefined) return known;
        const image = await store.image(p.id);
        const found = image ? await hasFace(image).catch(() => false) : false;
        await store.setHasFace(p.id, found);
        return found;
      };
      const picked = await pickDaily({ photos: all, today, hasFace: cachedHasFace });
      ids = picked.map((p) => p.id);
      if (ids.length) await store.setDay(dateKey, ids);
    }
    dayIds.current = ids;

    const chosen = (ids ?? []).map((id) => byId.get(id)).filter((p): p is StoredPhoto => !!p);
    const photos = await Promise.all(
      chosen.map(async (p) => {
        const image = await store.image(p.id);
        return { id: p.id, takenAt: p.takenAt, ...(p.fileDated ? { fileDated: p.fileDated } : {}), src: image ? URL.createObjectURL(image) : "" };
      }),
    );
    urls.current.forEach((u) => URL.revokeObjectURL(u));
    urls.current = photos.map((p) => p.src).filter(Boolean);

    const counts = tally(all);
    setState((s) => ({
      loading: false,
      dateKey,
      photos,
      pools: {
        mine: { ...s.pools.mine, count: counts.pools.mine },
        family: { ...s.pools.family, count: counts.pools.family },
      },
      sources: withCounts(s.sources, counts.sources),
    }));
  }, [store, now, hasFace]);
  const refresh = useCallback(() => track(load()), [track, load]);

  useEffect(() => {
    // Loading from IndexedDB is the external system this effect syncs with.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  // A new local date brings a new set: check whenever the tab comes back into view.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && localDateKey(new Date(now())) !== state.dateKey) refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [now, refresh, state.dateKey]);

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const addFiles = useCallback(
    (pool: PoolId, files: File[]) =>
      track(
        (async () => {
          if (!store) return;
          const setPool = (patch: Partial<PoolState>) =>
            setState((s) => ({ ...s, pools: { ...s.pools, [pool]: { ...s.pools[pool], ...patch } } }));
          const result = await importPhotos(files, pool, store, { ...(decode ? { decode } : {}), onProgress: (progress) => setPool({ progress }) });
          setPool({ progress: undefined, skipped: result.skipped, count: tally(await store.list()).pools[pool] });
          // The day's set is fixed once full; until then, new photos can fill it.
          if (needsNewPick(dayIds.current)) await refresh();
        })(),
      ),
    [store, refresh, track, decode],
  );

  const addExport = useCallback(
    (source: SourceId, files: File[]) =>
      track(
        (async () => {
          if (!store) return;
          const set = (patch: Partial<SourceView>) => setState((s) => ({ ...s, sources: { ...s.sources, [source]: { ...s.sources[source], ...patch } } }));
          set({ opening: true, note: undefined });
          // Asks the browser not to clear these photos when the device runs low.
          void navigator.storage?.persist?.().catch(() => {});
          try {
            const result = await importExport(files, source, store, { ...(decode ? { decode } : {}), onProgress: (progress) => set({ opening: false, progress }) });
            set({ note: exportNote(result, source), count: tally(await store.list()).sources[source] });
          } catch {
            set({ note: "Something went wrong opening that. Your files are fine; try adding them again." });
          }
          set({ opening: false, progress: undefined });
          if (needsNewPick(dayIds.current)) await refresh();
        })(),
      ),
    [store, refresh, track, decode],
  );

  return { state, addFiles, addExport };
}
