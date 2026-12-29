import { useCallback, useRef, useState } from "react";
import "./daily5.css";
import { HeaderActions, Wordmark } from "../home/header-actions";
import type { NavProps } from "../home/main-nav";
import { FRAUNCES, NAVY, s } from "../home/units";
import { TabFrame } from "../shell/tab-frame";
import { PhotoAsk } from "./photo-ask";
import { PhotoPools } from "./photo-pools";
import { Polaroid } from "./polaroid";
import { GiftToast } from "./gift-toast";
import { SendSheet } from "./send-sheet";
import { SentFlight } from "./sent-flight";
import type { Daily5Card, FolderActions, PoolId, PoolView, RecipientSections, Sources } from "./types";

export type Daily5ScreenProps = {
  todayLabel: string;
  cards: readonly Daily5Card[];
  pools: readonly PoolView[];
  recipients: RecipientSections;
  onAddFiles: (pool: PoolId, files: File[]) => void;
  /** Where the browser can remember a pool's folder (D5-14). */
  folders?: FolderActions;
  /** Snap Memories and Other, below the two pools (docs/specs/photo-sources.md). */
  sources?: Sources;
  /** Shows the card asking for old photos; called when it's closed (SRC-9). */
  onCloseAsk?: () => void;
  onSend: (send: { cardId: string; recipientId: string; note: string }) => void;
  /** The send sheet's reassurance line, if it shows this time (D5-15). */
  reassurance?: string | null;
  /** The send sheet's words about who sees the photo, and about having nobody to send to (SHARE-11). */
  sheetText?: { privacy: string; nobody: string };
  /** The send sheet was closed without sending. */
  onCancelSend?: () => void;
  nav: NavProps;
  /** While today's set is still being picked. */
  loading?: boolean;
  /** Drop a photo in someone's mailbox (docs/specs/mail.md, MAIL-1). */
  onMailbox?: (cardId: string) => void;
  /** Send a photo as a gift (docs/specs/gifts.md, GIFT-17). */
  onGift?: (cardId: string) => void;
  /** "Wrapped and on its way to Leo", after a gift from here is sent. */
  toast?: string;
  onDismissToast?: () => void;
};

/** Daily 5 (docs/specs/daily5.md): today's five polaroids, the send sheet, and the photo pools. */
export function Daily5Screen({ todayLabel, cards, pools, recipients, onAddFiles, folders, sources, onCloseAsk, onSend, reassurance, sheetText, onCancelSend, nav, loading, onMailbox, onGift, toast, onDismissToast }: Daily5ScreenProps) {
  const [sending, setSending] = useState<(Daily5Card & { pick?: string }) | null>(null);
  const [flying, setFlying] = useState<{ key: number; src: string; color?: string } | null>(null);
  const poolsAt = useRef<HTMLDivElement>(null);
  const landed = useCallback(() => setFlying(null), []);

  return (
    <TabFrame nav={nav}>
      {/* Phones only: wide screens have the header in the frame. Display lives in the classes so md:hidden wins. */}
      <div className="flex items-center justify-between md:hidden" style={{ padding: `${s(44)} ${s(20)} 0` }}>
        <Wordmark size={28} ink={NAVY} />
        <HeaderActions nav={nav} />
      </div>

      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: `${s(10)} ${s(20)} ${s(12)}` }}>
        <h1 style={{ margin: 0, fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 700, fontSize: s(24) }}>Daily 5</h1>
        <span style={{ fontSize: s(13.5), fontWeight: 700, color: "#3F4664" }}>{todayLabel}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: s(30), padding: `0 ${s(14)} ${s(30)}` }}>
        {onCloseAsk && <PhotoAsk onAdd={() => poolsAt.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })} onClose={onCloseAsk} />}
        {cards.map((card, i) => (
          <Polaroid key={card.id} card={card} index={i} onSend={() => setSending(card)} onPlan={card.plan && (() => setSending({ ...card, pick: card.plan!.to }))} onMailbox={onMailbox && (() => onMailbox(card.id))} onGift={onGift && (() => onGift(card.id))} />
        ))}
        {!loading && cards.length === 0 && (
          <p data-tour="d5-empty" style={{ margin: `${s(8)} ${s(6)} 0`, fontFamily: FRAUNCES, fontStyle: "italic", fontSize: s(16), lineHeight: 1.4, color: "#3F4664" }}>
            Add your photos and your family’s below. Each day, five photos at least a week old will appear here.
          </p>
        )}
        <div ref={poolsAt} style={{ scrollMarginTop: s(20) }}>
          <PhotoPools pools={pools} onAddFiles={onAddFiles} folders={folders} sources={sources} loading={loading} />
        </div>
      </div>

      {sending && (
        <SendSheet
          photo={sending}
          recipients={recipients}
          reassurance={reassurance}
          {...sheetText}
          initialPick={sending.pick}
          onCancel={() => {
            setSending(null);
            onCancelSend?.();
          }}
          onSend={(recipientId, note) => {
            onSend({ cardId: sending.id, recipientId, note });
            const to = [...recipients.closest, ...recipients.others, ...recipients.people].find((p) => p.id === recipientId);
            setFlying({ key: Date.now(), src: sending.src, color: to?.kind === "group" ? to.palette.canopy : undefined });
            setSending(null);
          }}
        />
      )}
      {toast && <GiftToast text={toast} onDismiss={onDismissToast} />}
      {flying && <SentFlight key={flying.key} src={flying.src} color={flying.color} onDone={landed} />}
    </TabFrame>
  );
}
