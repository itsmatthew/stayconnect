# Circle chat (server)

Governed by `docs/adr/0001-privacy-and-storage-model.md`. Builds on `docs/specs/memories-backend.md` (groups, members). Code: `src/server/messages.ts`. Tests: `tests/server/messages.test.ts`, `tests/server/http/shared-circles.test.ts`. HTTP: API-27 and API-28 in `docs/specs/memories-api.md`. The app's side: `docs/specs/shared-circles.md`.
Callers pass the acting `userId` (the verified Clerk user id).

- **CHAT-1** Only a current member can send to a circle. A non-member, an unknown circle and a malformed id are the same `NotFoundError`, and nothing is stored.
- **CHAT-2** A message is text, 1 to 2000 characters after trimming. Anything else is rejected and nothing is stored.
- **CHAT-3** The sender's device makes the message's id, so sending again after a lost connection stores it once and answers the same way. An id already used by someone else, or in another circle, is `NotFoundError`; the message it belongs to is unchanged and not revealed.
- **CHAT-4** Reading returns messages from every circle the caller is in, oldest first, starting when they joined: nothing from before. Leaving ends access at once.
- **CHAT-5** A read returns at most the newest 100 messages of each circle.

- **CHAT-6** Sending a message to a circle replies (BE-10) to every photo its sender has received there, so those photos show for whoever sent them (BE-8).

Chat messages are ordinary messages, not memories: they aren't sealed, and nobody is told whether they've been read.

TODO(decide before circles open beyond the friends test): how long chat messages are kept (ADR 0001 decision 7 covers memories only), and deleting your own message.
