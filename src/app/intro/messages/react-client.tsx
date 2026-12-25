"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Catching, ReactionFan, ReactionTray } from "@/components/messages/reactions";
import { TwoSecondRing } from "@/components/messages/two-second-ring";
import type { ThreadReaction } from "@/components/messages/types";
import type { Camera } from "../camera/camera";
import { useTwoSeconds } from "../camera/use-two-seconds";
import { classicPhotoId, type ReactionTarget, type ReactWith } from "../shared/shared-circles";
import type { FaceStore, SavedFace } from "./face-store";
import { CAMERA_PROBLEM } from "./right-now";
import { usePhotoUrls, type ImageSource } from "./use-photo-urls";

/** Reactions are small squares; the server takes no more than 512 KB (docs/specs/reactions-backend.md). */
const REACTION_PX = 480;

/** Reacting in one circle's chat (docs/specs/reactions.md). Everything rejects if it didn't get there. */
export type ReactionControls = {
  camera: Camera;
  faces: () => Promise<FaceStore>;
  /** A picked file as a small square. */
  prepare: (file: File, max: number) => Promise<Blob>;
  classics: readonly string[];
  react: (on: ReactionTarget, using: ReactWith) => Promise<void>;
  takeBack: (id: string) => Promise<void>;
  addClassic: (image: Blob) => Promise<void>;
  removeClassic: (id: string) => Promise<void>;
};

type Props = {
  controls: ReactionControls;
  images: ImageSource | null;
  circle: string;
  /** The message, and whether its reactions are being looked at or added to. */
  on: ReactionTarget & { quote: string; mine: boolean; reactions: readonly ThreadReaction[] };
  mode: "see" | "react";
  onReactToo: () => void;
  onClose: () => void;
  /** Runs work the thread reports on: what's happening, then nothing or that it failed. */
  report: (doing: string, failed: string, work: () => Promise<void>) => void;
};

export function ReactClient({ controls, images, circle, on, mode, onReactToo, onClose, report }: Props) {
  const [catching, setCatching] = useState(false);
  const [status, setStatus] = useState<string>();
  /** Changes to the photos you react with: the tray stays open, so it says how it went. */
  const change = async (doing: string, failed: string, work: () => Promise<void>) => {
    setStatus(doing);
    setStatus(
      await work().then(
        () => undefined,
        () => failed,
      ),
    );
  };
  const faces = useFaces(controls.faces);
  const classics = usePhotoUrls(images, controls.classics.map(classicPhotoId));

  if (mode === "see")
    return (
      <ReactionFan
        quote={on.quote}
        mine={on.mine}
        reactions={on.reactions}
        onReact={onReactToo}
        onTakeBack={(id) => {
          onClose();
          report("Taking it back…", "That didn’t go through. Try again.", () => controls.takeBack(id));
        }}
        onClose={onClose}
      />
    );

  const react = (using: ReactWith) => {
    onClose();
    report("Sending your reaction…", "Your reaction didn’t send. Tap the message to try again.", () => controls.react({ kind: on.kind, id: on.id }, using));
  };
  const onCaught = (image: Blob) => {
    // Kept first, so it's there to use again if sending fails.
    void faces.add(image, true);
    react({ image, caught: true });
  };
  return (
    <ReactionTray
      quote={on.quote}
      status={status}
      onCatch={() => setCatching(true)}
      catching={catching && <CatchFace camera={controls.camera} circle={circle} onCaught={onCaught} onCancel={() => setCatching(false)} />}
      banks={[
        {
          label: "Your faces",
          faces: faces.list.map((f) => ({ id: f.id, src: f.src, caught: f.caught })),
          addLabel: "Add a photo of yourself to your faces",
          addWord: "PHOTO",
          note: "Faces you catch save here automatically, on this device only.",
          onUse: (id) => {
            const f = faces.list.find((x) => x.id === id);
            // Only one caught this moment says so.
            if (f) react({ image: f.image, caught: false });
          },
          onAdd: (file) => void change("Adding your photo…", "We couldn’t read that photo.", async () => faces.add(await controls.prepare(file, REACTION_PX), false)),
          onRemove: (id) => void faces.remove(id),
        },
        {
          label: `${circle} classics`,
          faces: controls.classics.map((id) => ({ id, src: classics[classicPhotoId(id)] })),
          addLabel: `Add an inside joke to ${circle} classics`,
          addWord: "ADD",
          note: `Everyone in ${circle} can use, add to and take out of these. They stay until someone does.`,
          onUse: (classicId) => react({ classicId }),
          onAdd: (file) => void change("Adding your photo…", "Your photo wasn’t added. Try again.", async () => controls.addClassic(await controls.prepare(file, REACTION_PX))),
          onRemove: (id) => void change("Taking it out…", "That didn’t go through. Try again.", () => controls.removeClassic(id)),
        },
      ]}
      onClose={onClose}
    />
  );
}

function CatchFace({ camera, circle, onCaught, onCancel }: { camera: Camera; circle: string; onCaught: (image: Blob) => void; onCancel: () => void }) {
  const { videoRef, phase } = useTwoSeconds(camera, { facing: "front", max: REACTION_PX, square: true, onCaught, onCancel });
  return <Catching circle={circle} ring={<TwoSecondRing videoRef={videoRef} counting={phase === "counting"} mirrored />} problem={phase === "blocked" || phase === "none" ? CAMERA_PROBLEM[phase] : undefined} />;
}

/** Your faces, with something to draw each from. */
function useFaces(open: () => Promise<FaceStore>) {
  const [saved, setSaved] = useState<SavedFace[]>([]);
  /** Opened for each use and closed after: catching a face closes the tray while it's still being saved. */
  const using = useCallback(
    async <T,>(work: (s: FaceStore) => Promise<T>): Promise<T> => {
      const store = await open();
      try {
        return await work(store);
      } finally {
        store.close();
      }
    },
    [open],
  );
  useEffect(() => {
    let live = true;
    using((s) => s.all()).then(
      (all) => live && setSaved(all),
      // Private browsing may refuse storage: the camera and classics still work.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [using]);
  const byId = useMemo<ImageSource>(() => ({ image: async (id) => saved.find((f) => f.id === id)?.image }), [saved]);
  const urls = usePhotoUrls(byId, saved.map((f) => f.id));
  const change = (work: (s: FaceStore) => Promise<void>) => using(async (s) => (await work(s), s.all())).then(setSaved, () => {});
  return {
    list: saved.map((f) => ({ ...f, src: urls[f.id] })),
    add: (image: Blob, caught: boolean) => change((s) => s.add({ id: crypto.randomUUID(), caught, at: Date.now(), image })),
    remove: (id: string) => change((s) => s.remove(id)),
  };
}
