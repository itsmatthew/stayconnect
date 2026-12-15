# components/plans

"When X, I'll Y" plans as pure views (spec: `docs/specs/plans.md`): `plans-screen.tsx` (the Me screen: the list and the maker) and `plan-card.tsx` (the card a day plan arrives in). No design reference yet, so they reuse the nudge screens' parts (`../nudges/parts.tsx`).

- Never import from `src/app`. Sentences and names come in as props: the app writes them.
- A plan is the person's own words played back: no streaks, counts or "you missed".
