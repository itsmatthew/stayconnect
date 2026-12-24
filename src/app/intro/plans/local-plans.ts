import { emptyPlans, readPlans, type PlanStore } from "./plans";

export const plansKey = (suffix: string) => `nowandthen.plans.v1${suffix}`;

/** TODO(server): your plans, kept in this browser. Nobody else ever sees them. */
export function localPlans(suffix: string): PlanStore {
  const key = plansKey(suffix);
  return {
    load: async () => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? readPlans(JSON.parse(raw)) : emptyPlans;
      } catch {
        return emptyPlans;
      }
    },
    save: async (s) => {
      try {
        localStorage.setItem(key, JSON.stringify(s));
      } catch {
        // Blocked: the change still holds until the app closes.
      }
    },
  };
}
