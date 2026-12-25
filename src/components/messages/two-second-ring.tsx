import type { ReactNode, Ref } from "react";
import { FRAUNCES, NAVY, s } from "../home/units";
import "./messages.css";

/** The round live picture with a red ring closing around it for two seconds, then a flash (docs/specs/reactions.md, RX-10). */
export function TwoSecondRing({ videoRef, counting, mirrored, track = "#EADDB8" }: { videoRef: Ref<HTMLVideoElement>; counting: boolean; /** Like a mirror, for the front camera; the picture itself isn't flipped. */ mirrored: boolean; track?: string }) {
  return (
    <div style={{ position: "relative", width: s(236), height: s(236) }}>
      <svg viewBox="0 0 236 236" aria-hidden="true" style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }}>
        <circle cx="118" cy="118" r="112" fill="none" stroke={track} strokeWidth="7" />
        {counting && <circle className="ms-anim" cx="118" cy="118" r="112" fill="none" stroke="#C8432B" strokeWidth="7" strokeLinecap="round" strokeDasharray="704" style={{ animation: "ms-ring 2s linear both" }} />}
      </svg>
      <span style={{ position: "absolute", inset: s(12), borderRadius: "50%", overflow: "hidden", background: NAVY }}>
        <video ref={videoRef} muted playsInline aria-hidden="true" style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", transform: mirrored ? "scaleX(-1)" : undefined }} />
      </span>
      {counting && (
        <>
          <span className="ms-anim ms-flash" aria-hidden="true" style={{ position: "absolute", inset: s(12), borderRadius: "50%", background: "#fff", opacity: 0, animation: "ms-flash .5s ease-out 1.95s both", pointerEvents: "none" }} />
          <span style={{ position: "absolute", left: "50%", top: s(18), translate: "-50% 0", display: "flex", alignItems: "center", gap: s(5), padding: `${s(3)} ${s(9)}`, borderRadius: s(10), background: "rgba(27,31,52,.7)", color: "#fff", fontSize: s(11), fontWeight: 800, letterSpacing: ".06em" }}>
            <span className="ms-anim" aria-hidden="true" style={{ width: s(7), height: s(7), borderRadius: "50%", background: "#FF4A3A", animation: "ms-blink .6s steps(2) infinite" }} />
            LIVE
          </span>
        </>
      )}
    </div>
  );
}

const outline = { minHeight: 44, padding: `${s(10)} ${s(20)}`, borderRadius: s(24), border: `${s(2)} solid #FBF4DD`, background: "none", color: "#FBF4DD", font: "inherit", fontWeight: 800, fontSize: s(15), cursor: "pointer" } as const;

/** "Right now": the whole screen, since what's caught is sent (docs/specs/shared-circles.md, SHARE-12). */
export function RightNowScreen({ ring, status, problem, onFlip, onCancel }: { ring: ReactNode; status: string; /** The camera didn't open: only this and a way out. */ problem?: string; onFlip: () => void; onCancel: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Right now"
      className="[--s:min(100vw/390,1.1px)]"
      style={{ position: "fixed", inset: 0, zIndex: 22, background: "#0C0E1C", color: "#FBF4DD", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: s(24), padding: s(24), textAlign: "center" }}
    >
      {!problem && ring}
      <div role="status" style={{ fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 700, fontSize: s(19), maxWidth: s(300) }}>
        {problem ?? status}
      </div>
      <div style={{ display: "flex", gap: s(12) }}>
        <button type="button" onClick={onCancel} style={outline}>
          {problem ? "Close" : "Cancel"}
        </button>
        {!problem && (
          <button type="button" onClick={onFlip} style={outline}>
            Flip camera
          </button>
        )}
      </div>
    </div>
  );
}
