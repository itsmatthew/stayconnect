import { useId } from "react";
import { FRAUNCES, KARLA, NAVY, s } from "../home/units";
import "./onboarding.css";

type Props = {
  signedIn: boolean;
  busy: boolean;
  /** Why joining didn't work, in plain words. */
  problem?: string;
  /** Trying again won't help. */
  over: boolean;
  onJoin: () => void;
  onClose: () => void;
};

/** "Your spot's saved", for someone who opened an invite (docs/specs/shared-circles.md, SHARE-5). TODO(design): no screen for this yet; it borrows the invite card's words and look. */
export function JoinScreen({ signedIn, busy, problem, over, onJoin, onClose }: Props) {
  const title = useId();
  return (
    <div role="dialog" aria-modal="true" aria-labelledby={title} className="fixed inset-0 z-50 overflow-y-auto [--s:min(calc(100vw/390),1.1px)]" style={{ fontFamily: KARLA, color: NAVY, background: "radial-gradient(ellipse at 50% 22%, #FBF2D6, #F1E2B8 78%)" }}>
      <div className="wl-fade" style={{ width: s(390), maxWidth: "100%", minHeight: "100%", margin: "0 auto", boxSizing: "border-box", padding: `${s(60)} ${s(24)} ${s(40)}`, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <span aria-hidden="true" className="wl-glow" style={{ marginTop: "auto", width: s(96), height: s(96), boxSizing: "border-box", borderRadius: "50%", border: "3px dashed #C8432B", background: "rgba(255,229,138,.35)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 700, fontSize: s(24) }}>
          you
        </span>
        <h1 id={title} style={{ margin: `${s(24)} 0 0`, fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(32), lineHeight: 1.05 }}>
          Your spot’s saved.
        </h1>
        <p style={{ margin: `${s(12)} 0 0`, maxWidth: s(300), fontSize: s(16), lineHeight: 1.45, color: "#3F4664" }}>A friend saved you a spot in their circle.{signedIn ? "" : " Sign in so they know it’s you."}</p>
        <p style={{ margin: `${s(10)} 0 0`, maxWidth: s(300), fontSize: s(13.5), lineHeight: 1.45, color: "#6A604C" }}>Only people in the circle can see your name and what you send there. We never sell it.</p>
        <p role="status" style={{ margin: `${s(16)} 0 0`, minHeight: s(22), fontSize: s(14.5), fontWeight: 700, color: "#B43A2A" }}>
          {problem}
        </p>
        <div style={{ marginTop: "auto", width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: s(8) }}>
          {!over && (
            <button
              type="button"
              onClick={onJoin}
              disabled={busy}
              style={{ width: "100%", height: s(58), minHeight: 44, borderRadius: s(29), border: `2px solid ${NAVY}`, color: "#FFF6DA", background: busy ? "#B9AE8C" : "#C8432B", boxShadow: `0 4px 0 ${NAVY}`, fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 700, fontSize: s(20), cursor: busy ? "default" : "pointer" }}
            >
              {busy ? "One moment…" : "Take your spot"}
            </button>
          )}
          <button type="button" onClick={onClose} style={{ minHeight: 44, padding: `0 ${s(16)}`, border: 0, background: "none", color: NAVY, fontFamily: KARLA, fontWeight: 700, fontSize: s(15), cursor: "pointer" }}>
            {over ? "Close" : "Not now"}
          </button>
        </div>
      </div>
    </div>
  );
}
