import { FRAUNCES, NAVY, s } from "../home/units";
import { CloseX, MainButton, MUTED, NudgeCard } from "../nudges/parts";

/** A day plan coming up (docs/specs/plans.md, PLAN-6): your own words, one button, free to put away. */
export function PlanCard({ sentence, button, onAct, onClose }: { sentence: string; button: string; onAct: () => void; onClose: () => void }) {
  return (
    <NudgeCard title="Your plan" onClose={onClose}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <span style={{ fontSize: s(10.5), fontWeight: 800, letterSpacing: ".14em", textTransform: "uppercase", color: "#B43A2A" }}>Your plan</span>
        <CloseX onClick={onClose} />
      </div>
      <p style={{ margin: `${s(2)} 0 0`, fontSize: s(13.5), fontWeight: 700, color: MUTED }}>You said:</p>
      <p style={{ margin: `${s(4)} 0 ${s(16)}`, fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(20), lineHeight: 1.25, color: NAVY }}>{sentence}</p>
      <MainButton onClick={onAct}>{button}</MainButton>
      <button type="button" onClick={onClose} style={{ display: "block", width: "100%", minHeight: 44, marginTop: s(6), border: 0, background: "none", fontWeight: 800, fontSize: s(13.5), color: MUTED, cursor: "pointer" }}>
        Not today
      </button>
    </NudgeCard>
  );
}
