# src/server

Data-access layer for groups and memories (`docs/specs/memories-backend.md`, ADR `docs/adr/0001-privacy-and-storage-model.md`).

- Every function takes `(db, userId, ...)`. `userId` is the verified Clerk id from the session, never from a request body or URL.
- Every group-scoped call starts with `requireMember` or joins `group_members` for the caller. Deny by default.
- Unknown ids and ids you may not see throw the same `NotFoundError`. Don't add a distinct "forbidden" error: it leaks which ids exist.
- A write that touches several tables is one SQL statement (CTE). Neon's HTTP driver can't hold a transaction across separate queries.
- Only this folder talks to the database. Pages, components, and route handlers call these functions.
- Migrations live in `db/migrations`, must be idempotent, and run in numeric order (`npm run db:migrate`).
- Invites (`invites.ts`, `docs/specs/group-invites-backend.md`): owner-only via `requireOwner`; a plain member and a non-member both get `NotFoundError`. The token's plaintext exists only in `createInvite`'s return value, and only `hashToken(token)` is stored. Never select, log, or return `token_hash`.
- Members (`members.ts`, `docs/specs/group-membership.md`): one function covers leave and remove. A member may remove themself; an owner may remove anyone; everyone else gets `NotFoundError`. The last owner cannot be removed (`LastOwnerError`, checked inside the same statement as the delete). Removal is not a ban: a still-valid invite lets the person rejoin, so revoke the link first.
- Profiles (`profiles.ts`, `docs/specs/profiles-backend.md`): a display name and an avatar URL per user, stored on `users`. Never import Clerk here: `seedProfile` takes Clerk's values as plain arguments. A name the user chose is never overwritten by a seed. Names are trimmed in JavaScript (SQL `trim()` ignores tabs and newlines) and the database check repeats the limits. Avatar links are kept only if they are `https://`. `getProfiles` joins the caller's own membership row, so a non-member gets `NotFoundError`.
- Joining (`previewInvite`, `joinWithInvite`): every bad token is the same `NotFoundError` and counts toward the rate limit (`RateLimitedError`); a full group is `GroupFullError`. The join is one statement whose use-count update re-checks `use_count < max_uses`, which is what stops two people taking the last use. Don't split it into check-then-write. PGlite can't test that race; the opt-in Neon test does.
- Chat (`messages.ts`, `docs/specs/group-chat-backend.md`): the message id comes from the sender's device, so a resend is stored once; an id that isn't the caller's own is `NotFoundError`. Reads start from when the caller joined.
- Photos (`photos.ts`, `docs/specs/circle-photos-backend.md`): images go through the `PhotoStorage` interface; `blob-photos.ts` is the only file that imports Vercel Blob. Store the image first, then the row, and remove the image if the row fails. `readPhoto` goes through `getMemory`: never hand out a key or a storage address. `stripJpeg` runs on every upload.
- Reactions (`reactions.ts`, `docs/specs/reactions-backend.md`): who may see one is always asked of what it's on (`requireTarget`). `reactionsOn` trusts its ids, so pass only ids the caller was just allowed to read. Deleting a memory cascades to its reactions' rows, so remove their images first (`purgePhotos`).
