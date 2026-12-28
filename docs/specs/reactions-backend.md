# Reactions and classics (server)

Governed by `docs/adr/0001-privacy-and-storage-model.md`. Builds on `docs/specs/group-chat-backend.md` and `docs/specs/circle-photos-backend.md`. Code: `src/server/reactions.ts`. Tests: `tests/server/reactions.test.ts`, `tests/server/http/reactions.test.ts`. HTTP: API-31 to API-36. The app's side: `docs/specs/reactions.md`.

- **RX-1** A reaction is a picture on a chat message or a photo, in the same circle. Only someone who may see that message (CHAT-4) or photo (BE-9) can react to it; for everyone else it's `NotFoundError` and nothing is stored. The picture is stripped like any photo (PHOTO-2).
- **RX-2** Reacting to a photo you received replies to that photo (BE-10), so whoever sent it sees both. Reacting to a message replies to nothing.
- **RX-3** Whoever may see the message or photo sees its reactions and their pictures. Nobody else does: not people who joined after a message, nor people who left.
- **RX-4** One each per message: a new one takes the old one's place, and the old picture is deleted. You can take back your own, and only your own.
- **RX-5** A picture is at most 512 KB, and one person can react to 200 messages in 24 hours (`RateLimitedError`).
- **RX-6** A classic is a photo the circle keeps to react with. Anyone in the circle can add one, see them all, and use them there and nowhere else. A circle holds 40.
- **RX-7** Anyone in the circle can take a classic out, since it may be a picture of them. Reactions made with it go too.
- **RX-8** After 60 days a reaction is hidden, and really deleted the next time anyone sends a photo or reacts. A photo's reactions are deleted with it. Classics are the one exception to ADR 0001 decision 7: they stay until someone takes them out, and the app says so.
