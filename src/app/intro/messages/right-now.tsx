"use client";

import { useState } from "react";
import { RightNowScreen, TwoSecondRing } from "@/components/messages/two-second-ring";
import type { Camera, Facing } from "../camera/camera";
import { useTwoSeconds } from "../camera/use-two-seconds";

const MAX = 1200;
export const CAMERA_PROBLEM = {
  blocked: "Your camera is off for this app. You can turn it on in your browser’s settings.",
  none: "We couldn’t open your camera.",
};

/** The camera, two seconds, and the photo's on its way (docs/specs/shared-circles.md, SHARE-12). */
export function RightNow({ camera, to, onCaught, onCancel }: { camera: Camera; to: string; onCaught: (image: Blob) => void; onCancel: () => void }) {
  const [facing, setFacing] = useState<Facing>("front");
  const { videoRef, phase } = useTwoSeconds(camera, { facing, max: MAX, square: true, onCaught, onCancel });
  return (
    <RightNowScreen
      ring={<TwoSecondRing videoRef={videoRef} counting={phase === "counting"} mirrored={facing === "front"} track="rgba(255,255,255,.15)" />}
      status={phase === "counting" ? `Sending to ${to} in two seconds…` : "Opening your camera…"}
      problem={phase === "blocked" || phase === "none" ? `${CAMERA_PROBLEM[phase]} You can still send one from your camera roll.` : undefined}
      onFlip={() => setFacing(facing === "front" ? "back" : "front")}
      onCancel={onCancel}
    />
  );
}
