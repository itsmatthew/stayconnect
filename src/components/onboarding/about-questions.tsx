import type { CSSProperties, ReactNode } from "react";
import { FRAUNCES, KARLA, NAVY, s } from "../home/units";
import "./onboarding.css";

const CREAM = "#FFF6DA";
const MUTED = "#6A604C";
const LABEL = "#7A6B48";
const RED = "#C8432B";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export type AboutQuestionsProps = {
  step: 1 | 2 | 3 | 4;
  name: string;
  onName: (text: string) => void;
  nameMax: number;
  /** 1 to 12, or undefined until picked. */
  month?: number;
  day?: number;
  /** Days the picked month can have. */
  days: number;
  onMonth: (m: number | undefined) => void;
  onDay: (d: number | undefined) => void;
  places: readonly string[];
  placeDraft: string;
  onPlaceDraft: (text: string) => void;
  placeMax: number;
  onAddPlace: () => void;
  onRemovePlace: (place: string) => void;
  /** Next is allowed on this step. */
  ready: boolean;
  onNext: () => void;
  onSkip: () => void;
  onBack: () => void;
  onNudges: (on: boolean) => void;
};

const fieldLabel: CSSProperties = { display: "block", margin: `0 0 ${s(7)} ${s(4)}`, fontSize: s(11), fontWeight: 800, letterSpacing: ".18em", textTransform: "uppercase", color: LABEL };
const field: CSSProperties = { boxSizing: "border-box", width: "100%", height: s(56), padding: `0 ${s(18)}`, borderRadius: s(16), border: `2px solid ${NAVY}`, background: "#FFFBF0", fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(20), color: NAVY, outline: "none", boxShadow: `0 3px 0 ${NAVY}` };

function MainButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{ width: "100%", height: s(58), minHeight: 44, borderRadius: s(29), border: `2px solid ${NAVY}`, color: CREAM, background: disabled ? "#B9AE8C" : RED, boxShadow: `0 4px 0 ${NAVY}`, fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 700, fontSize: s(20), cursor: disabled ? "default" : "pointer", transition: "background .25s" }}
    >
      {children}
    </button>
  );
}

function QuietButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} style={{ minHeight: 44, padding: `0 ${s(16)}`, border: 0, background: "none", color: MUTED, fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 600, fontSize: s(16), cursor: "pointer" }}>
      {children}
    </button>
  );
}

function Title({ title, line }: { title: string; line: string }) {
  return (
    <div style={{ textAlign: "center", padding: `0 ${s(6)}` }}>
      <h1 style={{ margin: 0, fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(30), lineHeight: 1.08 }}>{title}</h1>
      <p style={{ margin: `${s(8)} 0 0`, fontSize: s(15), lineHeight: 1.4, color: MUTED }}>{line}</p>
    </div>
  );
}

/**
 * A few questions for a new person (docs/specs/onboarding.md, ONB-23 to ONB-27), on the letter's cream paper, one at a
 * time. TODO(design): not in the reference yet; drawn from the welcome letter and Start a circle. Pure.
 */
export function AboutQuestions(p: AboutQuestionsProps) {
  return (
    <div role="dialog" aria-modal="true" aria-label="A few questions" className="fixed inset-0 z-50 overflow-y-auto [--s:min(calc(100vw/390),1.1px)]" style={{ fontFamily: KARLA, color: NAVY, background: "radial-gradient(ellipse at 50% 22%, #FBF2D6, #F1E2B8 78%)" }}>
      <div style={{ width: s(390), maxWidth: "100%", minHeight: "100%", margin: "0 auto", boxSizing: "border-box", padding: `${s(46)} ${s(24)} ${s(40)}`, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 44 }}>
          {p.step > 1 ? (
            <button type="button" aria-label="Back" onClick={p.onBack} style={{ width: 44, height: 44, marginLeft: s(-12), padding: 0, border: 0, background: "none", color: NAVY, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
          ) : (
            <span />
          )}
          <span style={{ fontSize: s(11), fontWeight: 800, letterSpacing: ".18em", textTransform: "uppercase", color: LABEL }}>{`${p.step} of 4`}</span>
          <span style={{ width: 44 }} />
        </div>
        <div key={p.step} className="wl-fade" style={{ flex: 1, display: "flex", flexDirection: "column", marginTop: s(30) }}>
          {p.step === 1 && <NameStep {...p} />}
          {p.step === 2 && <BirthdayStep {...p} />}
          {p.step === 3 && <PlacesStep {...p} />}
          {p.step === 4 && <NudgeStep {...p} />}
        </div>
      </div>
    </div>
  );
}

function Foot({ p, skip }: { p: AboutQuestionsProps; skip?: boolean }) {
  return (
    <div style={{ marginTop: "auto", paddingTop: s(30), display: "flex", flexDirection: "column", alignItems: "center", gap: s(8) }}>
      <MainButton onClick={p.onNext} disabled={!p.ready}>
        Next
      </MainButton>
      {skip && <QuietButton onClick={p.onSkip}>Skip</QuietButton>}
    </div>
  );
}

function NameStep(p: AboutQuestionsProps) {
  return (
    <>
      <Title title="What do your friends call you?" line="Your first name or a nickname. It goes on your letters and invites." />
      <label style={{ display: "block", marginTop: s(30) }}>
        <span style={fieldLabel}>Your name</span>
        <input
          type="text"
          value={p.name}
          maxLength={p.nameMax}
          autoComplete="given-name"
          placeholder="e.g. Jackson"
          onChange={(e) => p.onName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && p.ready) p.onNext();
          }}
          style={field}
        />
      </label>
      <Foot p={p} />
    </>
  );
}

function BirthdayStep(p: AboutQuestionsProps) {
  const select: CSSProperties = { ...field, appearance: "none", cursor: "pointer" };
  return (
    <>
      <Title title="When’s your birthday?" line="Just the month and day. Your circle gets a reminder a week before." />
      <div style={{ display: "flex", gap: s(12), marginTop: s(30) }}>
        <label style={{ flex: 2 }}>
          <span style={fieldLabel}>Month</span>
          <select value={p.month ?? ""} onChange={(e) => p.onMonth(e.target.value ? Number(e.target.value) : undefined)} style={select}>
            <option value="">Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label style={{ flex: 1 }}>
          <span style={fieldLabel}>Day</span>
          <select value={p.day ?? ""} onChange={(e) => p.onDay(e.target.value ? Number(e.target.value) : undefined)} style={select}>
            <option value="">Day</option>
            {Array.from({ length: p.days }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Foot p={p} skip />
    </>
  );
}

function PlacesStep(p: AboutQuestionsProps) {
  return (
    <>
      <Title title="Where did you grow up?" line="Add every place that feels like home." />
      <label style={{ display: "block", marginTop: s(30) }}>
        <span style={fieldLabel}>A place you grew up</span>
        <span style={{ display: "flex", gap: s(10) }}>
          <input
            type="text"
            value={p.placeDraft}
            maxLength={p.placeMax}
            placeholder="e.g. Gainesville"
            onChange={(e) => p.onPlaceDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                p.onAddPlace();
              }
            }}
            style={{ ...field, flex: 1, minWidth: 0 }}
          />
          <button type="button" onClick={p.onAddPlace} style={{ flex: "none", height: s(56), minWidth: 44, padding: `0 ${s(18)}`, borderRadius: s(16), border: `2px solid ${NAVY}`, background: NAVY, color: CREAM, fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(17), cursor: "pointer" }}>
            Add
          </button>
        </span>
      </label>
      {p.places.length > 0 && (
        <ul style={{ listStyle: "none", margin: `${s(18)} 0 0`, padding: 0, display: "flex", flexWrap: "wrap", gap: s(8) }}>
          {p.places.map((place) => (
            <li key={place} style={{ display: "flex", alignItems: "center", gap: s(2), padding: `0 ${s(4)} 0 ${s(14)}`, borderRadius: 999, background: "#FFFBF0", border: `${s(2)} solid #DCCB9A`, fontWeight: 700, fontSize: s(15) }}>
              <span>{place}</span>
              <button type="button" aria-label={`Remove ${place}`} onClick={() => p.onRemovePlace(place)} style={{ width: 44, height: 44, padding: 0, border: 0, background: "none", color: MUTED, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Foot p={p} skip />
    </>
  );
}

const PROMISES = [
  "Every 10 to 15 days: three people and an idea for reaching out.",
  "Sunday evenings: a private check-in. Only you see your answer.",
  "Never ads, never a feed, never anything to keep you here.",
];

function NudgeStep(p: AboutQuestionsProps) {
  return (
    <>
      <Title title="Let us nudge you" line="Most apps nudge you to keep scrolling. Ours only nudge you toward your people." />
      <ul style={{ listStyle: "none", margin: `${s(28)} 0 0`, padding: `${s(18)} ${s(18)}`, borderRadius: s(18), background: "#1E2547", color: CREAM, display: "flex", flexDirection: "column", gap: s(14) }}>
        {PROMISES.map((line, i) => (
          <li key={line} style={{ display: "flex", gap: s(12), alignItems: "flex-start", fontSize: s(15), lineHeight: 1.4 }}>
            <span aria-hidden="true" style={{ flex: "none", width: s(10), height: s(10), marginTop: s(6), borderRadius: "50%", background: ["#F7CB4D", "#E8846B", "#9CC28A"][i] }} />
            <span>{line}</span>
          </li>
        ))}
      </ul>
      <p style={{ margin: `${s(14)} ${s(6)} 0`, fontSize: s(13), lineHeight: 1.4, color: MUTED, textAlign: "center" }}>For now they show when you open the app. You can change this any time in Me.</p>
      <div style={{ marginTop: "auto", paddingTop: s(30), display: "flex", flexDirection: "column", alignItems: "center", gap: s(8) }}>
        <MainButton onClick={() => p.onNudges(true)}>Turn on nudges</MainButton>
        <QuietButton onClick={() => p.onNudges(false)}>Not now</QuietButton>
      </div>
    </>
  );
}
