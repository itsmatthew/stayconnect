# app/intro/shared

Circles that live on the server: sign-in, joining, live chat (spec: `docs/specs/shared-circles.md`; tests: `tests/shared/`). Off unless `NEXT_PUBLIC_SHARED_CIRCLES=on`.

- `shared-circles.ts` is plain TypeScript: the `CirclesApi` and `SharedService` interfaces, and turning server circles, people and messages into the app's own shapes.
- `http-circles.ts` is the real `CirclesApi`; tests pass a fake. `clerk-app-client.tsx` is the only file under `intro` that imports Clerk.
- `use-shared-circles.ts` polls, sends, and retries what didn't go out. Messages land in the ordinary chat state through the reducer's `sync` and `settle` actions.
- Never show something as sent before the server has it, and never offer a shared circle for something that can't reach it yet (photos, gifts).
