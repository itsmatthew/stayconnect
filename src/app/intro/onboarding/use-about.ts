"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { emptyAbout, type About, type AboutStore } from "./about";

/** Your answers (ONB-23 to ONB-26): loaded once; `save` keeps a whole new set at once. */
export function useAbout(store: AboutStore): { about: About; loaded: boolean; save: (a: About) => void } {
  const [saved] = useState(store);
  const [about, setAbout] = useState<About>(emptyAbout);
  const [loaded, setLoaded] = useState(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    void saved.load().then((a) => {
      if (!live.current) return;
      setAbout(a);
      setLoaded(true);
    });
    return () => {
      live.current = false;
    };
  }, [saved]);
  const save = useCallback(
    (a: About) => {
      setAbout(a);
      void saved.save(a);
    },
    [saved],
  );
  return { about, loaded, save };
}
