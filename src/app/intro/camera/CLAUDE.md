# app/intro/camera

The two-second camera (spec: `docs/specs/reactions.md`, RX-10; tests: `tests/shared/reactions.test.tsx`), used to send a photo from a chat and to catch a reaction.

- `camera.ts` is the only file that touches `getUserMedia`. Everything else takes a `Camera`; tests pass a fake.
- `use-two-seconds.ts` counts only once a picture is showing, and takes nothing if it's cancelled, unmounted or the app is hidden. Always close the feed: the camera light must go off.
