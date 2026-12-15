import { CircleToggle, type CirclesView } from "./circle-toggle";
import { CREAM, FRAUNCES, KARLA, NAVY, s } from "./units";
import type { NavProps } from "./main-nav";
import { TabFrame } from "../shell/tab-frame";

type HomeEmptyProps = {
  nav: NavProps;
  /** "Start a circle" (docs/specs/onboarding.md, ONB-7). */
  onStartCircle: () => void;
  /** "or send someone a memory": Daily 5. */
  onDaily5: () => void;
  view: CirclesView;
  onViewChange: (v: CirclesView) => void;
  /** The welcome letter is new: a card that opens it (docs/specs/onboarding.md, ONB-2). */
  onOpenLetter?: () => void;
};

/** Home with no circles yet (docs/specs/home.md, HOME-12): one young sapling, "Start a circle", and a way to send a first memory. The toggle still leads to Your circle. */
export function HomeEmpty({ nav, onStartCircle, onDaily5, view, onViewChange, onOpenLetter }: HomeEmptyProps) {
  return (
    <TabFrame nav={nav}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: `${s(24)} ${s(28)} ${s(32)}`, textAlign: "center" }}>
        <CircleToggle value={view} onChange={onViewChange} />
        {onOpenLetter ? <LetterCard onOpen={onOpenLetter} /> : <div style={{ height: s(48) }} />}
        <Sapling />
        <p style={{ margin: `${s(22)} 0 0`, maxWidth: s(330), fontFamily: FRAUNCES, fontWeight: 700, fontSize: s(20), lineHeight: 1.3, letterSpacing: s(-0.2) }}>
          Start a circle with the people you’re closest to, or wait for someone to send you a memory.
        </p>
        <button
          type="button"
          onClick={onStartCircle}
          style={{
            marginTop: s(24),
            height: s(48),
            padding: `0 ${s(28)}`,
            borderRadius: s(24),
            border: `${s(2)} solid ${NAVY}`,
            background: "#4E7A5C",
            color: "#FFF6DA",
            boxShadow: `0 ${s(3)} 0 ${NAVY}`,
            fontFamily: FRAUNCES,
            fontStyle: "italic",
            fontWeight: 700,
            fontSize: s(17),
            cursor: "pointer",
          }}
        >
          Start a circle
        </button>
        <button
          type="button"
          onClick={onDaily5}
          style={{ marginTop: s(14), padding: s(6), border: "none", background: "none", color: NAVY, fontFamily: KARLA, fontWeight: 700, fontSize: s(15), textDecoration: "underline", textUnderlineOffset: s(3), cursor: "pointer" }}
        >
          or send someone a memory
        </button>
      </div>
    </TabFrame>
  );
}

/** The welcome letter is waiting (ONB-2): a sealed envelope and a button that opens it right here. */
function LetterCard({ onOpen }: { onOpen: () => void }) {
  return (
    <div
      className="hm-letter-card"
      style={{
        display: "flex",
        alignItems: "center",
        gap: s(14),
        width: "100%",
        maxWidth: s(340),
        margin: `${s(18)} 0 ${s(14)}`,
        padding: s(14),
        borderRadius: s(18),
        border: `${s(2)} solid ${NAVY}`,
        background: CREAM,
        boxShadow: `0 ${s(3)} 0 ${NAVY}`,
        textAlign: "left",
      }}
    >
      <Envelope />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontFamily: FRAUNCES, fontWeight: 700, fontSize: s(17), lineHeight: 1.2 }}>A letter is waiting for you</p>
        <p style={{ margin: `${s(4)} 0 ${s(10)}`, fontFamily: KARLA, fontSize: s(13.5), lineHeight: 1.35 }}>From Harrison &amp; Jackson: what Now &amp; Then is, and how to start.</p>
        <button
          type="button"
          onClick={onOpen}
          style={{ height: s(36), padding: `0 ${s(16)}`, borderRadius: s(18), border: `${s(2)} solid ${NAVY}`, background: "#B5413A", color: "#FFF6DA", fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 700, fontSize: s(15), cursor: "pointer" }}
        >
          Open your letter
        </button>
      </div>
    </div>
  );
}

/** A small sealed envelope with a red wax seal. */
function Envelope() {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 48" style={{ width: s(64), height: s(48), flex: "none" }}>
      <rect x="2" y="4" width="60" height="40" rx="4" fill="#F4E6C4" stroke={NAVY} strokeWidth="2" />
      <path d="M3 6L32 28L61 6" fill="none" stroke={NAVY} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="32" cy="28" r="6" fill="#B5413A" stroke={NAVY} strokeWidth="1.5" />
    </svg>
  );
}

/** A young tree in the home scenery's palette: a thin trunk, two leaves and a small green canopy on a mound. */
function Sapling() {
  return (
    <svg role="img" aria-label="A young sapling" viewBox="0 0 200 180" style={{ width: s(200), height: s(180), display: "block" }}>
      <ellipse cx="100" cy="160" rx="78" ry="16" fill="#C9B27A" opacity=".55" />
      <ellipse cx="100" cy="158" rx="52" ry="10" fill="#8FA86A" />
      <path d="M100 158C99 130 101 108 100 82" fill="none" stroke="#8C4A2B" strokeWidth="5" strokeLinecap="round" />
      <path d="M100 124C88 118 78 108 74 96C88 96 98 106 100 120" fill="#6E9A5A" stroke="#3F5F4C" strokeWidth="2" strokeLinejoin="round" />
      <path d="M100 112C112 104 124 100 134 102C128 114 114 118 101 116" fill="#7FAE68" stroke="#3F5F4C" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="100" cy="66" r="26" fill="#5E8068" stroke="#3F5F4C" strokeWidth="2" />
      <circle cx="91" cy="57" r="9" fill="#B8D2BE" opacity=".7" />
    </svg>
  );
}
