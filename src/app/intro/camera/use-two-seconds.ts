"use client";

import { useEffect, useRef, useState } from "react";
import { CameraError, type Camera, type CameraFeed, type CameraProblem, type Facing } from "./camera";

export const COUNT_MS = 2_000;
/** The flash is seen before the camera goes away. */
const FLASH_MS = 300;

export type TwoSecondsPhase = "opening" | "counting" | CameraProblem;

type Options = { facing: Facing; max: number; square: boolean; onCaught: (image: Blob) => void; onCancel: () => void };

/**
 * Two seconds, then the picture (docs/specs/reactions.md, RX-10). Counting starts only once the person can see themselves, so
 * never while they're reading a permission question. Unmounting, or leaving the app, stops it and nothing is taken.
 */
export function useTwoSeconds(camera: Camera, { facing, max, square, onCaught, onCancel }: Options) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<{ facing: Facing; phase: TwoSecondsPhase }>({ facing, phase: "opening" });
  const latest = useRef({ onCaught, onCancel });
  useEffect(() => {
    latest.current = { onCaught, onCancel };
  });

  useEffect(() => {
    let live = true;
    let feed: CameraFeed | undefined;
    const set = (phase: TwoSecondsPhase) => live && setState({ facing, phase });
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const onHide = () => {
      if (document.visibilityState === "hidden") latest.current.onCancel();
    };
    void (async () => {
      try {
        feed = await camera.open(facing);
        if (!live || !videoRef.current) return feed.close();
        await feed.show(videoRef.current);
        if (!live) return;
        document.addEventListener("visibilitychange", onHide);
        set("counting");
        await wait(COUNT_MS);
        if (!live) return;
        const image = await feed.snap(max, square);
        await wait(FLASH_MS);
        if (!live) return;
        // Off before anything else happens with the picture.
        feed.close();
        latest.current.onCaught(image);
      } catch (e) {
        feed?.close();
        set(e instanceof CameraError ? e.problem : "none");
      }
    })();
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onHide);
      feed?.close();
    };
  }, [camera, facing, max, square]);

  // After a flip, the last camera's count isn't this one's.
  return { videoRef, phase: state.facing === facing ? state.phase : ("opening" as const) };
}
