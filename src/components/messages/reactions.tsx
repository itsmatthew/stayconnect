import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { CAVEAT, FRAUNCES, NAVY, s } from "../home/units";
import { PickArea } from "../shared/header-photo";
import { Sheet } from "../shared/sheet";
import "./messages.css";
import type { ThreadMessage, ThreadReaction } from "./types";

// Photo reactions, from the designer's group chat (docs/specs/reactions.md): the stack on a message, the tray, and the stack fanned out.

/** How many a message shows; the rest are in the fan. */
const STACKED = 4;
const tilt = (i: number) => `${i % 2 ? 6 : -5}deg`;
const face = (src?: string) => ({ backgroundColor: NAVY, backgroundImage: src && `url("${src}")`, backgroundSize: "cover", backgroundPosition: "center" });

/** What a message is, in a few words: "say less", or "a photo from Jul 2, 2019". */
export const quoteOf = (m: ThreadMessage) => (m.kind === "memory" ? `a photo from ${m.dateLabel}` : m.text);

/** A message you can tap to react to, with the reactions it has on its corner. */
export function Reactable({ m, onReact, onSee, children }: { m: ThreadMessage; onReact: () => void; onSee: () => void; children: ReactNode }) {
  const reactions = m.reactions ?? [];
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onReact();
  };
  return (
    <div style={{ position: "relative", marginTop: reactions.length ? s(20) : 0, transition: "margin .25s" }}>
      <div role="button" tabIndex={0} aria-label={`React to ${m.mine ? "your" : "this"} message: ${quoteOf(m)}`} onClick={onReact} onKeyDown={onKey} style={{ cursor: "pointer" }}>
        {children}
      </div>
      {reactions.length > 0 && (
        <button
          type="button"
          aria-label={`See ${reactions.length === 1 ? "1 reaction" : `${reactions.length} reactions`}`}
          onClick={onSee}
          style={{ position: "absolute", top: s(-28), [m.mine ? "left" : "right"]: s(-26), display: "flex", flexDirection: m.mine ? "row" : "row-reverse", padding: `${s(4)} ${s(9)}`, border: 0, background: "none", cursor: "pointer", zIndex: 2 }}
        >
          {reactions.slice(-STACKED).map((r, i) => (
            <span key={r.id} className="ms-anim" style={{ position: "relative", width: s(32), height: s(32), boxSizing: "border-box", margin: `0 ${s(-4.5)}`, borderRadius: s(9), border: `${s(2.5)} solid #FFFBF0`, boxShadow: `0 ${s(3)} ${s(8)} rgba(27,31,52,.3)`, transform: `rotate(${tilt(i)})`, animation: "ms-land .55s cubic-bezier(.3,1.3,.5,1) backwards", ...face(r.src) }}>
              {r.caught && <span style={{ position: "absolute", right: s(-5), top: s(-5), width: s(10), height: s(10), boxSizing: "border-box", borderRadius: "50%", background: "#E0482B", border: `${s(2)} solid #FFFBF0` }} />}
            </span>
          ))}
        </button>
      )}
    </div>
  );
}

export type BankFace = { id: string; src?: string; caught?: boolean };
/** A set of photos to react with. */
export type Bank = { label: string; faces: readonly BankFace[]; /** What `+` adds. */ addLabel: string; addWord: string; note: string; onUse: (id: string) => void; onAdd: (file: File) => void; onRemove: (id: string) => void };

/** The tray: catch your face, or pick from your faces or the circle's classics. `catching` takes its place while the camera is open. */
export function ReactionTray({ quote, banks, status, onCatch, catching, onClose }: { quote: string; banks: readonly Bank[]; /** How adding or taking out a photo is going. */ status?: string; onCatch: () => void; catching?: ReactNode; onClose: () => void }) {
  const [tab, setTab] = useState(0);
  const [removing, setRemoving] = useState(false);
  const bank = banks[tab];
  const tile: CSSProperties = { position: "relative", aspectRatio: "1", borderRadius: s(14), boxSizing: "border-box", padding: 0, cursor: "pointer" };
  return (
    <Sheet
      title="React"
      heading={
        <span style={{ flex: 1, minWidth: 0, fontSize: s(13.5), color: "#6A604C", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          Reacting to <b style={{ color: NAVY }}>“{quote}”</b>
        </span>
      }
      onCancel={onClose}
    >
      {catching || (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: s(14), padding: `${s(12)} ${s(14)}`, borderRadius: s(20), background: "#FFFBF0", border: `${s(1.5)} solid #DCCB9A` }}>
            <button
              type="button"
              aria-label="Catch your face: take a two second reaction with the front camera"
              onClick={onCatch}
              style={{ flex: "none", width: s(66), height: s(66), borderRadius: "50%", border: 0, padding: 0, background: "#C8432B", boxShadow: `0 0 0 ${s(3)} #FFFBF0, 0 0 0 ${s(5.5)} #C8432B, 0 ${s(4)} ${s(10)} rgba(200,67,43,.35)`, display: "flex", alignItems: "center", justifyContent: "center", color: "#FFF6DA", cursor: "pointer" }}
            >
              <svg width={s(28)} height={s(28)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="8.5" />
                <circle cx="9" cy="10.5" r=".9" fill="currentColor" />
                <circle cx="15" cy="10.5" r=".9" fill="currentColor" />
                <path d="M8.5 14.5c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2" />
              </svg>
            </button>
            <div>
              <div style={{ fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(18) }}>Catch your face</div>
              <div style={{ fontSize: s(13.5), lineHeight: 1.35, color: "#6A604C", marginTop: s(2) }}>Two seconds, front camera. Your real reaction, no retakes.</div>
            </div>
          </div>

          <div role="tablist" style={{ display: "flex", gap: s(6), padding: s(3), borderRadius: s(14), background: "#EADDB8" }}>
            {banks.map((b, i) => (
              <button
                key={b.label}
                type="button"
                role="tab"
                aria-selected={i === tab}
                onClick={() => {
                  setTab(i);
                  setRemoving(false);
                }}
                style={{ flex: 1, minWidth: 0, minHeight: s(40), padding: `0 ${s(6)}`, borderRadius: s(11), border: 0, background: i === tab ? "#FFFBF0" : "transparent", color: i === tab ? NAVY : "#6B5C38", fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(15), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", cursor: "pointer" }}
              >
                {b.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={bank.label} style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: s(10) }}>
            {bank.faces.map((f, i) => (
              <button key={f.id} type="button" aria-label={`${removing ? "Take out" : "React with"} photo ${i + 1}`} onClick={() => (removing ? bank.onRemove(f.id) : bank.onUse(f.id))} style={{ ...tile, border: 0, boxShadow: `0 ${s(2)} 0 rgba(43,51,80,.25)`, ...face(f.src) }}>
                {f.caught && !removing && <span style={{ position: "absolute", left: s(5), bottom: s(5), padding: `${s(1)} ${s(5)}`, borderRadius: s(6), background: "rgba(27,31,52,.75)", color: "#FFF6DA", fontSize: s(9), fontWeight: 800, letterSpacing: ".06em" }}>CAUGHT</span>}
                {removing && <span aria-hidden="true" style={{ position: "absolute", right: s(-5), top: s(-5), width: s(24), height: s(24), borderRadius: "50%", background: "#C8432B", color: "#FFF6DA", fontWeight: 800, fontSize: s(16), lineHeight: s(22) }}>×</span>}
              </button>
            ))}
            {!removing && (
              <PickArea label={bank.addLabel} onPick={bank.onAdd} style={{ ...tile, border: `${s(2)} dashed #B9A473`, color: "#6B5C38", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: s(2), fontSize: s(22), fontWeight: 800, lineHeight: 1 }}>
                <span aria-hidden="true">+</span>
                <span aria-hidden="true" style={{ fontSize: s(9.5), letterSpacing: ".06em" }}>
                  {bank.addWord}
                </span>
              </PickArea>
            )}
          </div>
          <div role="status" style={{ textAlign: "center", fontSize: s(13), fontWeight: 800, ...(status ? {} : { display: "none" }) }}>
            {status}
          </div>
          <div style={{ textAlign: "center", fontSize: s(12), fontWeight: 700, color: "#6B5C38" }}>
            {bank.note}{" "}
            {bank.faces.length > 0 && (
              <button type="button" onClick={() => setRemoving(!removing)} style={{ border: 0, padding: `${s(8)} ${s(4)}`, background: "none", font: "inherit", fontWeight: 800, color: "#B43A2A", textDecoration: "underline", cursor: "pointer" }}>
                {removing ? "Done" : "Take one out"}
              </button>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}

/** The tray while the camera is open. */
export function Catching({ ring, circle, problem }: { ring: ReactNode; circle: string; problem?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: `${s(4)} 0`, textAlign: "center" }}>
      {!problem && ring}
      <div role="status" style={{ fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 700, fontSize: s(18), marginTop: s(14) }}>
        {problem ?? "catching your reaction…"}
      </div>
      {!problem && <div style={{ fontSize: s(12), color: "#6B5C38", marginTop: s(3) }}>Only {circle} can see it, for 60 days.</div>}
    </div>
  );
}

/** A message's reactions, fanned out big. Anywhere closes it. */
export function ReactionFan({ quote, mine, reactions, onReact, onTakeBack, onClose }: { quote: string; mine: boolean; reactions: readonly ThreadReaction[]; onReact: () => void; onTakeBack: (id: string) => void; onClose: () => void }) {
  const own = reactions.find((r) => r.mine);
  const count = reactions.length === 1 ? "1 reaction" : `${reactions.length} reactions`;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={count}
      onClick={onClose}
      className="ms-anim [--s:min(100vw/390,1.1px)]"
      style={{ position: "fixed", inset: 0, zIndex: 21, overflowY: "auto", background: "rgba(27,31,52,.86)", animation: "hm-fade .2s ease-out", display: "flex", padding: `${s(40)} ${s(20)}` }}
    >
      <div style={{ margin: "auto", maxWidth: s(390), display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ maxWidth: s(280), padding: `${s(9)} ${s(14)}`, borderRadius: s(18), background: mine ? "#C8432B" : "#FFFBF0", color: mine ? "#FFF6DA" : "#22283F", fontSize: s(15), lineHeight: 1.3, overflowWrap: "anywhere" }}>{quote}</div>
        <div style={{ fontSize: s(11), fontWeight: 800, letterSpacing: ".16em", textTransform: "uppercase", color: "#E6DFC8", margin: `${s(22)} 0 ${s(6)}` }}>{count}</div>
        <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: s(4), padding: `${s(10)} 0` }}>
          {reactions.map((r, i) => (
            <figure key={r.id} className="ms-anim" style={{ width: s(128), margin: `0 ${s(-6)}`, padding: `${s(7)} ${s(7)} 0`, background: "#FFFBF0", boxShadow: `0 ${s(12)} ${s(26)} rgba(0,0,0,.4)`, transform: `rotate(${tilt(i)})`, animation: `ms-fan .45s cubic-bezier(.3,1.3,.5,1) ${i * 0.07}s backwards` }}>
              <div role="img" aria-label={r.mine ? "Your reaction" : `${r.who}’s reaction`} style={{ position: "relative", height: s(128), ...face(r.src) }}>
                {r.caught && (
                  <span style={{ position: "absolute", left: s(6), top: s(6), display: "flex", alignItems: "center", gap: s(4), padding: `${s(2)} ${s(7)}`, borderRadius: s(8), background: "rgba(27,31,52,.78)", color: "#fff", fontSize: s(9.5), fontWeight: 800, letterSpacing: ".06em" }}>
                    <span style={{ width: s(6), height: s(6), borderRadius: "50%", background: "#FF4A3A" }} />
                    CAUGHT LIVE
                  </span>
                )}
              </div>
              <figcaption style={{ fontFamily: CAVEAT, fontWeight: 700, fontSize: s(20), lineHeight: s(30), textAlign: "center", color: NAVY, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.who}</figcaption>
            </figure>
          ))}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onReact();
          }}
          style={{ marginTop: s(22), padding: `${s(11)} ${s(22)}`, minHeight: 44, borderRadius: 999, border: `${s(2)} solid ${NAVY}`, background: "#C8432B", color: "#FFF6DA", fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 800, fontSize: s(17), boxShadow: `0 ${s(3)} 0 ${NAVY}`, cursor: "pointer" }}
        >
          {own ? "React again" : "React too"}
        </button>
        {own && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTakeBack(own.id);
            }}
            style={{ marginTop: s(8), minHeight: 44, border: 0, background: "none", color: "#FBF4DD", font: "inherit", fontSize: s(14), fontWeight: 800, textDecoration: "underline", cursor: "pointer" }}
          >
            Take yours back
          </button>
        )}
        <button type="button" onClick={onClose} style={{ marginTop: s(4), minHeight: 44, border: 0, background: "none", font: "inherit", fontSize: s(12), color: "#D9D2BC", cursor: "pointer" }}>
          tap anywhere to close
        </button>
      </div>
    </div>
  );
}
