import { type CSSProperties, type ReactNode } from "react";
import type { Party } from "../home/types";
import { FRAUNCES, KARLA, NAVY, s } from "../home/units";
import { PartyAvatar } from "../messages/avatar";
import { CARD, Kicker, MainButton, MUTED, RED, SCREEN, useEscape } from "../nudges/parts";

export type PlanRow = { id: string; sentence: string };
export type Choice<T extends string | number> = { value: T; label: string };

type ScreenProps = { rows: readonly PlanRow[]; full: boolean; onRemove: (id: string) => void; onMake: () => void; onBack: () => void };

/** Me → Your plans (docs/specs/plans.md, PLAN-1, PLAN-2). */
export function PlansScreen({ rows, full, onRemove, onMake, onBack }: ScreenProps) {
  useEscape(onBack);
  return (
    <Page title="Your plans" back="Back to Me" onBack={onBack}>
      <p style={{ margin: `${s(10)} 0 0`, fontSize: s(13.5), lineHeight: 1.4, color: "#3F4664" }}>Pick when, then what you’ll do. When it happens, we’ll remind you in your own words.</p>
      <ul aria-label="Your plans" style={{ listStyle: "none", margin: `${s(18)} 0 0`, padding: 0, display: "flex", flexDirection: "column" }}>
        {rows.map((r) => (
          <li key={r.id} style={{ display: "flex", alignItems: "center", gap: s(12), padding: `${s(10)} 0`, borderBottom: `${s(1.5)} dotted #D8C794` }}>
            <span style={{ flex: 1, fontFamily: FRAUNCES, fontWeight: 700, fontSize: s(16), lineHeight: 1.3 }}>{r.sentence}</span>
            <button type="button" aria-label={`Remove: ${r.sentence}`} onClick={() => onRemove(r.id)} style={{ flex: "none", minHeight: 44, padding: `0 ${s(4)}`, border: 0, background: "none", fontWeight: 800, fontSize: s(12), color: "#B43A2A", cursor: "pointer" }}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      {!rows.length && <p style={{ margin: 0, fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 600, fontSize: s(15) }}>No plans yet.</p>}
      <MainButton onClick={onMake} disabled={full} style={{ marginTop: s(22) }}>
        Make a plan
      </MainButton>
      {full && <p style={{ margin: `${s(8)} 0 0`, textAlign: "center", fontSize: s(12), fontWeight: 700, color: MUTED }}>That’s plenty for now.</p>}
    </Page>
  );
}

type MakerProps = {
  people: readonly Party[];
  who?: string;
  onWho: (id: string) => void;
  whenKinds: readonly Choice<string>[];
  whenKind: string;
  onWhenKind: (k: string) => void;
  /** The year or weekday choice for the picked kind of "when". */
  detail: { label: string; options: readonly Choice<number>[]; value: number; onChange: (v: number) => void };
  actions: readonly Choice<string>[];
  action: string;
  onAction: (a: string) => void;
  preview: string;
  canSave: boolean;
  onSave: () => void;
  onCancel: () => void;
};

/** Making a plan (PLAN-3): who, when, what you'll do, and the sentence as it stands. */
export function PlanMaker(p: MakerProps) {
  useEscape(p.onCancel);
  return (
    <Page title="Make a plan" back="Cancel" onBack={p.onCancel}>
      <Section label="Who">
        <div role="group" aria-label="Who" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", rowGap: s(6), marginTop: s(10) }}>
          {p.people.map((party) => {
            const on = p.who === party.id;
            return (
              <button key={party.id} type="button" aria-label={party.name} aria-pressed={on} onClick={() => p.onWho(party.id)} style={{ padding: `${s(6)} 0 ${s(4)}`, border: 0, borderRadius: s(14), background: on ? "#FBE3D8" : "transparent", color: NAVY, display: "flex", flexDirection: "column", alignItems: "center", gap: s(9), cursor: "pointer" }}>
                <span style={{ display: "block", borderRadius: "50%", boxShadow: on ? `0 0 0 ${s(5)} ${RED}` : "none" }}>
                  <PartyAvatar party={party} size={48} />
                </span>
                <span style={{ fontFamily: FRAUNCES, fontWeight: 700, fontSize: s(12), textAlign: "center" }}>{party.name}</span>
              </button>
            );
          })}
        </div>
        {!p.people.length && <p style={{ margin: `${s(10)} 0 0`, fontFamily: FRAUNCES, fontStyle: "italic", fontWeight: 600, fontSize: s(15) }}>No circles yet</p>}
      </Section>
      <Section label="When">
        <Chips label="When" choices={p.whenKinds} value={p.whenKind} onPick={p.onWhenKind} />
        <label style={{ display: "flex", alignItems: "center", gap: s(10), marginTop: s(10), fontSize: s(13.5), fontWeight: 800 }}>
          {p.detail.label}
          <select value={p.detail.value} onChange={(e) => p.detail.onChange(Number(e.target.value))} style={{ minHeight: 44, padding: `0 ${s(12)}`, borderRadius: s(22), border: `${s(2)} solid ${NAVY}`, background: CARD, fontFamily: "inherit", fontSize: s(13.5), fontWeight: 700, color: NAVY }}>
            {p.detail.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </Section>
      <Section label="I’ll">
        <Chips label="I’ll" choices={p.actions} value={p.action} onPick={p.onAction} />
      </Section>
      <p aria-live="polite" style={{ margin: `${s(24)} 0 0`, padding: `${s(14)} ${s(16)}`, borderRadius: s(18), border: `${s(2)} dashed ${NAVY}`, fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(18), lineHeight: 1.3 }}>
        {p.preview}
      </p>
      <MainButton onClick={p.onSave} disabled={!p.canSave} style={{ marginTop: s(18) }}>
        Save plan
      </MainButton>
    </Page>
  );
}

function Chips({ label, choices, value, onPick }: { label: string; choices: readonly Choice<string>[]; value: string; onPick: (v: string) => void }) {
  return (
    <div role="group" aria-label={label} style={{ display: "flex", flexWrap: "wrap", gap: s(8), marginTop: s(10) }}>
      {choices.map((c) => {
        const on = c.value === value;
        return (
          <button key={c.value} type="button" aria-pressed={on} onClick={() => onPick(c.value)} style={{ minHeight: 44, padding: `0 ${s(14)}`, borderRadius: 999, border: `${s(2)} solid ${NAVY}`, background: on ? "#F7CB4D" : CARD, fontFamily: "inherit", fontSize: s(13.5), fontWeight: 800, color: NAVY, cursor: "pointer" }}>
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section style={{ marginTop: s(22) }}>
      <Kicker>{label}</Kicker>
      {children}
    </section>
  );
}

/** A full screen in the nudge settings' look, with a round back button. */
function Page({ title, back, onBack, children }: { title: string; back: string; onBack: () => void; children: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-40 overflow-y-auto [--s:min(calc(100vw/390),1.1px)]" style={{ background: SCREEN, fontFamily: KARLA, color: NAVY } as CSSProperties}>
      <div style={{ width: s(390), maxWidth: "100%", margin: "0 auto", boxSizing: "border-box", padding: `${s(58)} ${s(20)} ${s(40)}`, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: s(12), marginLeft: s(-6) }}>
          <button type="button" aria-label={back} onClick={onBack} style={{ flex: "none", width: s(40), height: s(40), minWidth: 44, minHeight: 44, borderRadius: "50%", border: `${s(2)} solid ${NAVY}`, background: CARD, padding: 0, display: "flex", alignItems: "center", justifyContent: "center", color: NAVY, cursor: "pointer" }}>
            <svg width={s(18)} height={s(18)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <h1 style={{ margin: 0, fontFamily: FRAUNCES, fontWeight: 800, fontSize: s(28), lineHeight: s(40) }}>{title}</h1>
        </div>
        {children}
      </div>
    </div>
  );
}
