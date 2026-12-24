# Circle photos (server)

Governed by `docs/adr/0001-privacy-and-storage-model.md` (decisions 2, 4, 6, 7). Builds on `docs/specs/memories-backend.md`: a photo is a memory with an image. Code: `src/server/photos.ts`. Tests: `tests/server/photos.test.ts`, `tests/server/http/photos.test.ts`. HTTP: API-29 and API-30.

- **PHOTO-1** Only a current member can send a photo to a circle, and only when someone else is in it (BE-3, BE-4). It goes to everyone in the circle at that moment; people who join later don't see it.
- **PHOTO-2** Everything written inside the file (place, camera, time, comments, thumbnail) is removed before it's stored, whatever the app did first. A file that isn't a readable JPEG is rejected.
- **PHOTO-3** With it: up to 500 characters, the date it was taken, and whether that date came from the camera or only the file.
- **PHOTO-4** A photo is either sealed (its sender sees it once someone replies, BE-8) or not (sent in the chat: everyone sees it at once).
- **PHOTO-5** Reading returns, for every circle the caller is in, the photos they received and the ones they sent and may see, at most the newest 30 of each circle, never expired or deleted ones. The image is given only to someone who may read the memory (BE-9), through our server: its storage address is never given out.
- **PHOTO-6** Sending a photo to a circle replies to every photo its sender has received there, like a message does (CHAT-6).
- **PHOTO-7** One person can send 60 photos in 24 hours (`RateLimitedError`). Sending the same id again stores it once. If anything fails, neither the image nor the row stays.
- **PHOTO-8** After 60 days (BE-6), or when its sender deletes it (BE-12), a photo is hidden at once, and the image and row are really deleted the next time anyone sends a photo. TODO(re-evaluate when circles open beyond the friends test): a daily job, so it never waits for a send.
