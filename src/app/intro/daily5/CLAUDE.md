# app/intro/daily5

Daily 5 wiring (spec: `docs/specs/daily5.md`; tests: `tests/daily5/`).

- Rules are pure in `daily-pick.ts` (eligibility: not this past week, 3+2 split, faces, seeding). Change them there, with a test, not in `use-daily5.ts`.
- `AppClient` owns the photo store (`useStore`) and closes it on unmount only after tracked work settles. `useDaily5` runs every refresh and import through that `track`; route any new store writes through it too.
- `photo-store.ts` is plain IndexedDB, with metadata and images in separate stores. Only a photo someone sends to a shared circle leaves the browser, through our server (`docs/specs/shared-circles.md`, SHARE-11): don't add any other upload or a remote image service.
- `face-detector.ts` only *detects* faces (MediaPipe BlazeFace short-range). Never add recognition or embeddings. Its WASM is copied to `public/mediapipe/wasm` by `scripts/copy-mediapipe.mjs` (gitignored) and the model is committed in `public/mediapipe/`.
- Browser-only code (face detection, `createImageBitmap` decoding) is injected so tests can pass stand-ins. Check it by hand in a browser.
- Remembered folders (D5-14): `folders.ts` is the plain part (the handle shapes, `filesIn`), `browser-folders.ts` the File System Access API and the IndexedDB that keeps the handles (`nowandthen-folders`; desktop Chrome and Edge only, so it's checked by hand), `use-folders.ts` choose / check / forget. A folder's photos go in through `addFiles`, so duplicates are skipped as for any pick. `AppClient` takes `folders` to inject a stand-in.
- The send sheet's reassurance line (D5-15, `docs/principles.md` rule 4): the rule is pure in `reassure.ts`, with its localStorage store (`nowandthen.sends.v1`, which only counts sends; never who or what). Keep it independent of the photo, and only ever claim what the research shows until we have our own numbers.
- Exports (Snap Memories, Google, Facebook, Instagram; `docs/specs/photo-sources.md`): `zip.ts` reads a zip piece by piece, `export-photos.ts` finds the photos and their real dates, `import-export.ts` adds them and words the result. Never date a photo from the zip or the file there: that's the day the export was made. Never read photos from messages.
