"use client";

import { Daily5Screen } from "@/components/daily5/daily5-screen";
import type { RecipientSections } from "@/components/daily5/types";
import type { NavProps } from "@/components/home/main-nav";
import type { TrackStoreWork } from "../app-client";
import { useState } from "react";
import { noGiftDeps, useGiftMaker, type GiftDeps } from "../gifts/use-gift-maker";
import { DropClient, type DropDeps } from "../mail/drop-client";
import { ME, type ChatAction } from "../messages/conversations";
import { formatPhotoDate, formatToday } from "./format";
import type { PhotoStore } from "./photo-store";
import type { FolderAccess } from "./folders";
import { FEW_PHOTOS, type PhotoAskStore } from "./photo-ask";
import { emptyHistory, historyReducer, reassurance, type SendHistoryStore } from "./reassure";
import { localDateKey } from "./daily-pick";
import { photoPlanFor, type Plan } from "../plans/plans";
import { useDaily5 } from "./use-daily5";
import { useFolders } from "./use-folders";

type Daily5ClientProps = {
  store: PhotoStore | null;
  /** Keeps the store open until a pick or import in flight has finished writing. */
  track?: TrackStoreWork;
  now: () => number;
  hasFace: (image: Blob) => Promise<boolean>;
  recipients: RecipientSections;
  dispatch: (a: ChatAction) => void;
  nav: NavProps;
  /** For "send as a gift" (docs/specs/gifts.md, GIFT-17). */
  gifts?: GiftDeps;
  /** For "drop in a mailbox" (docs/specs/mail.md). */
  drops?: DropDeps;
  /** Decodes and downscales an added photo. */
  decode?: (f: File) => Promise<Blob>;
  /** Remembered folders, where the browser has them (D5-14). */
  folders?: FolderAccess;
  /** How many photos you've sent, for the send sheet's line (D5-15). */
  history?: SendHistoryStore;
  /** Whether the card asking for old photos was closed (docs/specs/photo-sources.md, SRC-9). */
  photoAsk?: PhotoAskStore;
  sheetText?: { privacy: string; nobody: string };
  /** Your plans, for a photo that matches one (docs/specs/plans.md, PLAN-5). */
  plans?: { list: readonly Plan[]; nameOf: (who: string) => string | undefined };
};

const POOL_LABELS = { mine: "My photos", family: "Family folder" } as const;
const POOL_HINTS = { family: "The family computer’s photos, or a shared album saved to a folder." } as const;

export function Daily5Client({ store, track, now, hasFace, recipients, dispatch, nav, gifts, drops, decode, folders, history: historyStore, photoAsk, sheetText, plans }: Daily5ClientProps) {
  const { state, addFiles, addExport } = useDaily5(store, now, hasFace, track, decode);
  const [askClosed, setAskClosed] = useState(() => !photoAsk || typeof window === "undefined" || photoAsk.closed());
  const photoCount = [...Object.values(state.pools), ...Object.values(state.sources)].reduce((n, p) => n + p.count, 0);
  const kept = useFolders(folders, addFiles);
  const [toast, setToast] = useState<string>();
  // Only ever read when the sheet opens, which never happens on the server.
  const [history, setHistory] = useState(() => (historyStore && typeof window !== "undefined" ? historyStore.load() : emptyHistory));
  const record = (a: "sent" | "cancelled") => {
    const next = historyReducer(history, a);
    setHistory(next);
    historyStore?.save(next);
  };
  const [dropping, setDropping] = useState<string | null>(null);
  const gift = useGiftMaker(gifts ?? noGiftDeps, { now, nav, onSent: (name) => setToast(`Wrapped and on its way to ${name}`) });
  const dropPhoto = state.photos.find((p) => p.id === dropping);
  const cards = state.photos.map((p) => {
    const dateLabel = formatPhotoDate(p.takenAt);
    const plan = plans && photoPlanFor(plans.list, p.takenAt, (w) => plans.nameOf(w) !== undefined);
    return { id: p.id, src: p.src, alt: `Photo from ${dateLabel}`, dateLabel, ...(plan ? { plan: { to: plan.who, label: `You planned: send this to ${plans!.nameOf(plan.who)}` } } : {}) };
  });

  return (
    <>
    <Daily5Screen
      todayLabel={formatToday(new Date(now()))}
      cards={cards}
      loading={state.loading}
      pools={(["mine", "family"] as const).map((id) => {
        const f = kept?.folders[id];
        return { id, label: POOL_LABELS[id], ...(id in POOL_HINTS ? { hint: POOL_HINTS[id as keyof typeof POOL_HINTS] } : {}), ...state.pools[id], ...(f?.folder ? { folder: f.folder.name } : {}), ...(f?.error ? { folderError: f.error } : {}) };
      })}
      folders={kept && { onChoose: (p) => void kept.choose(p), onCheck: (p) => void kept.check(p), onForget: (p) => void kept.forget(p) }}
      sources={{ byId: state.sources, onAdd: (source, files) => void addExport(source, files) }}
      onCloseAsk={
        askClosed || state.loading || photoCount >= FEW_PHOTOS
          ? undefined
          : () => {
              photoAsk?.close();
              setAskClosed(true);
            }
      }
      recipients={recipients}
      onAddFiles={addFiles}
      reassurance={historyStore ? reassurance(history, localDateKey(new Date(now()))) : null}
      sheetText={sheetText}
      onCancelSend={() => record("cancelled")}
      onSend={({ cardId, recipientId, note }) => {
        const photo = state.photos.find((p) => p.id === cardId);
        if (!photo) return;
        record("sent");
        // Sealed until a reply (docs/specs/messages.md, MSG-4).
        dispatch({
          type: "sendMemory",
          id: crypto.randomUUID(),
          conversationId: recipientId,
          photoId: cardId,
          takenAt: photo.takenAt,
          ...(photo.fileDated ? { fileDated: photo.fileDated } : {}),
          note,
          at: now(),
        });
      }}
      nav={nav}
      onGift={
        gifts &&
        ((cardId) => {
          const p = state.photos.find((x) => x.id === cardId);
          if (p) gift.start({ photo: { kind: "stored", photoId: p.id }, takenAt: p.takenAt, ...(p.fileDated ? { fileDated: p.fileDated } : {}) });
        })
      }
      onMailbox={drops && setDropping}
      toast={toast}
      onDismissToast={() => setToast(undefined)}
    />
    {gift.maker}
    {drops && dropPhoto && <DropClient {...drops} photo={{ id: dropPhoto.id, src: dropPhoto.src, alt: `Photo from ${formatPhotoDate(dropPhoto.takenAt)}`, takenAt: dropPhoto.takenAt }} from={ME} now={now} onClose={() => setDropping(null)} />}
    </>
  );
}
