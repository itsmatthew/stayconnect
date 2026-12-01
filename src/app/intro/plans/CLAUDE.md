# app/intro/plans

"When X, I'll Y" plans (spec: `docs/specs/plans.md`; tests: `tests/plans/`; why: `docs/principles.md`, implementation intentions).

- Rules are plain TypeScript in `plans.ts` (the sentence, which photo matches, which day plan is due, the reducer, reading what was saved). Change them there, with a test.
- `local-plans.ts` keeps them in this browser (a fake, TODO(server)); `use-plans.ts` loads and saves. Plans are private: never send them anywhere or show them to anyone else.
- `plans-client.tsx` holds the Me screen and maker (`PlansClient`) and the card a day plan arrives in (`PlanHost`). `AppClient` decides when a day plan shows (after the Sunday check-in, before a reach-out nudge, one thing at a time) and does its action; `Daily5Client` marks a matching photo.
- A plan only reminds, in the person's own words. No streaks, counts or "you missed".
