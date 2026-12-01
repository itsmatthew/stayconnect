// "When X happens, I'll do Y" plans (docs/specs/plans.md). Plain rules: what a plan says, when it comes up, what's kept.

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const MAX_PLANS = 10;
/** A day plan shows from 9 am local time (PLAN-6). */
export const SHOW_FROM_HOUR = 9;
/** How far back the year choice goes (PLAN-3). */
export const YEARS_BACK = 40;

export type When = { kind: "photo"; year: number } | { kind: "weekly"; day: number } | { kind: "monthly"; day: number };
export type DayAction = "message" | "memory" | "meet";
export type Plan = { id: string; who: string; when: When; action: "send" | DayAction };

/** The photo cue pairs with "send it to them"; a day pairs with the three others (PLAN-3). */
export const DAY_ACTIONS: readonly DayAction[] = ["message", "memory", "meet"];
export const ACTION_CHOICES: Record<"send" | DayAction, string> = {
  send: "send it to them",
  message: "message them",
  memory: "send them a memory",
  meet: "suggest meeting up",
};
export const ACTION_BUTTONS: Record<DayAction, (name: string) => string> = {
  message: (n) => `Message ${n}`,
  memory: () => "Send a memory",
  meet: () => "Suggest meeting up",
};

export function whenPhrase(w: When): string {
  if (w.kind === "photo") return `When a photo from ${w.year} comes up`;
  if (w.kind === "weekly") return `Every ${WEEKDAYS[w.day]}`;
  return `On the first ${WEEKDAYS[w.day]} of the month`;
}

/** PLAN-4: the plan as one sentence, in your own words. */
export function sentence(p: Plan, name: string): string {
  const does = { send: `send it to ${name}`, message: `message ${name}`, memory: `send ${name} a memory`, meet: `suggest meeting up with ${name}` }[p.action];
  return `${whenPhrase(p.when)}, I’ll ${does}.`;
}

/** The year choices, this year first (PLAN-3). */
export function yearChoices(today: Date): number[] {
  const y = today.getFullYear();
  return Array.from({ length: YEARS_BACK + 1 }, (_, i) => y - i);
}

/** PLAN-5: the first plan whose year matches the photo's, for someone still around. */
export function photoPlanFor(plans: readonly Plan[], takenAt: number, known: (who: string) => boolean): Plan | undefined {
  const year = new Date(takenAt).getFullYear();
  return plans.find((p) => p.when.kind === "photo" && p.when.year === year && known(p.who));
}

const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Is today this plan's day? */
export function isPlanDay(w: When, d: Date): boolean {
  if (w.kind === "weekly") return d.getDay() === w.day;
  if (w.kind === "monthly") return d.getDay() === w.day && d.getDate() <= 7;
  return false;
}

/** PLAN-6: the first day plan that's due now and hasn't shown today. */
export function duePlan(state: PlanState, t: number, known: (who: string) => boolean): Plan | undefined {
  const d = new Date(t);
  if (d.getHours() < SHOW_FROM_HOUR) return undefined;
  const today = localDay(d);
  return state.plans.find((p) => known(p.who) && isPlanDay(p.when, d) && state.shown[p.id] !== today);
}

export type PlanState = { plans: Plan[]; /** Plan id → the local day it last showed. */ shown: Record<string, string> };
export const emptyPlans: PlanState = { plans: [], shown: {} };

export type PlanAction = { type: "add"; plan: Plan } | { type: "remove"; id: string } | { type: "shown"; id: string; at: number };

export function planReducer(s: PlanState, a: PlanAction): PlanState {
  switch (a.type) {
    case "add":
      return s.plans.length >= MAX_PLANS || !validPlan(a.plan) ? s : { ...s, plans: [...s.plans, a.plan] };
    case "remove": {
      const shown = { ...s.shown };
      delete shown[a.id];
      return { plans: s.plans.filter((p) => p.id !== a.id), shown };
    }
    case "shown":
      return { ...s, shown: { ...s.shown, [a.id]: localDay(new Date(a.at)) } };
  }
}

const isDay = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 6;

export function validPlan(p: unknown): p is Plan {
  const r = p as Partial<Plan> | null;
  if (!r || typeof r.id !== "string" || typeof r.who !== "string" || !r.when) return false;
  const w = r.when as Partial<{ kind: string; year: unknown; day: unknown }>;
  if (w.kind === "photo") return Number.isInteger(w.year) && r.action === "send";
  if (w.kind === "weekly" || w.kind === "monthly") return isDay(w.day) && DAY_ACTIONS.includes(r.action as DayAction);
  return false;
}

export function readPlans(raw: unknown): PlanState {
  const r = raw as Partial<PlanState> | null;
  const plans = Array.isArray(r?.plans) ? r.plans.filter(validPlan).slice(0, MAX_PLANS) : [];
  const shown: Record<string, string> = {};
  if (r?.shown && typeof r.shown === "object") for (const [k, v] of Object.entries(r.shown)) if (typeof v === "string") shown[k] = v;
  return { plans, shown };
}

export type PlanStore = { load: () => Promise<PlanState>; save: (s: PlanState) => Promise<void> };
