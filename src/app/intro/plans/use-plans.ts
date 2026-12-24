"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { emptyPlans, planReducer, type PlanAction, type PlanState, type PlanStore } from "./plans";

/** Your plans and when each last showed: loaded once, each change saved; a change made before the load finishes is kept. */
export function usePlans(store: PlanStore): { state: PlanState; loaded: boolean; dispatch: (a: PlanAction) => void } {
  const [saved] = useState(store);
  const [state, setState] = useState(emptyPlans);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(state);
  const early = useRef<PlanAction[]>([]);
  const ready = useRef(false);
  useEffect(() => {
    let live = true;
    void saved.load().then((s) => {
      if (!live) return;
      ready.current = true;
      const next = early.current.reduce(planReducer, s);
      latest.current = next;
      setState(next);
      setLoaded(true);
      if (early.current.length) void saved.save(next);
    });
    return () => {
      live = false;
    };
  }, [saved]);
  const dispatch = useCallback(
    (a: PlanAction) => {
      if (!ready.current) early.current.push(a);
      const next = planReducer(latest.current, a);
      latest.current = next;
      setState(next);
      if (ready.current) void saved.save(next);
    },
    [saved],
  );
  return { state, loaded, dispatch };
}
