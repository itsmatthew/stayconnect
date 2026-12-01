"use client";

import { useState } from "react";
import type { Party } from "@/components/home/types";
import { PlanCard } from "@/components/plans/plan-card";
import { PlanMaker, PlansScreen } from "@/components/plans/plans-screen";
import { ACTION_BUTTONS, ACTION_CHOICES, DAY_ACTIONS, MAX_PLANS, sentence, WEEKDAYS, yearChoices, type DayAction, type Plan, type PlanAction, type PlanState, type When } from "./plans";

type WhenKind = When["kind"];
const WHEN_KINDS: readonly { value: WhenKind; label: string }[] = [
  { value: "photo", label: "A photo from a year comes up" },
  { value: "weekly", label: "Every week" },
  { value: "monthly", label: "Once a month" },
];
type Draft = { who?: string; kind: WhenKind; year: number; day: number; action: DayAction };

/** Me → Your plans (docs/specs/plans.md, PLAN-1 to PLAN-4). `people` are your circles and friends, ids being conversation ids. */
export function PlansClient({ state, dispatch, people, now, onBack }: { state: PlanState; dispatch: (a: PlanAction) => void; people: readonly Party[]; now: () => number; onBack: () => void }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const byId = new Map(people.map((p) => [p.id, p]));
  // A plan for someone gone is dropped from the list (PLAN-4).
  const live = state.plans.filter((p) => byId.has(p.who));

  if (!draft) {
    return (
      <PlansScreen
        rows={live.map((p) => ({ id: p.id, sentence: sentence(p, byId.get(p.who)!.name) }))}
        full={live.length >= MAX_PLANS}
        onRemove={(id) => dispatch({ type: "remove", id })}
        onMake={() => setDraft({ kind: "photo", year: new Date(now()).getFullYear() - 5, day: 0, action: "message" })}
        onBack={onBack}
      />
    );
  }

  const plan = toPlan(draft, "draft");
  const name = draft.who ? byId.get(draft.who)?.name ?? "them" : "them";
  // From the latest draft, so two quick changes both count.
  const set = (patch: Partial<Draft>) => setDraft((d) => d && { ...d, ...patch });
  const detail =
    draft.kind === "photo"
      ? { label: "Year", options: yearChoices(new Date(now())).map((y) => ({ value: y, label: String(y) })), value: draft.year, onChange: (year: number) => set({ year }) }
      : { label: "Day", options: WEEKDAYS.map((d, i) => ({ value: i, label: d })), value: draft.day, onChange: (day: number) => set({ day }) };
  return (
    <PlanMaker
      people={people}
      who={draft.who}
      onWho={(who) => set({ who })}
      whenKinds={WHEN_KINDS}
      whenKind={draft.kind}
      onWhenKind={(k) => set({ kind: k as WhenKind })}
      detail={detail}
      actions={draft.kind === "photo" ? [{ value: "send", label: ACTION_CHOICES.send }] : DAY_ACTIONS.map((a) => ({ value: a, label: ACTION_CHOICES[a] }))}
      action={plan.action}
      onAction={(a) => a !== "send" && set({ action: a as DayAction })}
      preview={sentence(plan, name)}
      canSave={!!draft.who}
      onSave={() => {
        if (!draft.who) return;
        dispatch({ type: "add", plan: toPlan(draft, crypto.randomUUID()) });
        setDraft(null);
      }}
      onCancel={() => setDraft(null)}
    />
  );
}

function toPlan(d: Draft, id: string): Plan {
  const who = d.who ?? "";
  if (d.kind === "photo") return { id, who, when: { kind: "photo", year: d.year }, action: "send" };
  return { id, who, when: { kind: d.kind, day: d.day }, action: d.action };
}

/** A day plan coming up over Circles (PLAN-6). `act` does the plan's action; either way it's put away for today. */
export function PlanHost({ plan, name, onAct, onDone }: { plan: Plan; name: string; onAct: (p: Plan) => void; onDone: () => void }) {
  const action = plan.action === "send" ? "message" : plan.action;
  return (
    <PlanCard
      sentence={sentence(plan, name)}
      button={ACTION_BUTTONS[action](name)}
      onAct={() => {
        onDone();
        onAct(plan);
      }}
      onClose={onDone}
    />
  );
}
