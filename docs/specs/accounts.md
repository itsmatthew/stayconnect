# Accounts and sign-in — TODO

> **Status: TODO, not built.** The plan from `docs/adr/0002-accounts-and-notifications.md`. Nothing here exists in the app yet, there are no tests for it, and the rows carry no spec IDs. When a branch builds a part, its items become numbered rows (`ACC-1`, …) with a failing test, in the same PR as the code.

> The first part is built, behind a switch: signing in to share or join a circle, and circles and chat on the server. Its rules are in `docs/specs/shared-circles.md`.

## When you're asked

- Signed out, everything you can do alone works: the intro, the questions, Daily 5, the Archive, your circle, plans, nudges you act on yourself (they open your own messages app until you sign in), and the Sunday check-in.
- The first time you send an invite, join from an invite, or send a memory, gift, mail drop or message, a sign-in sheet comes up first. After signing in, what you were doing carries on. Closing the sheet leaves things as they were, with nothing sent.
- The sheet says why, in plain words: "To send this to ‹name›, sign in. Your number is only for signing in and for friends who already have it to find you." (wording TODO(design)).

## How

- "Continue with your phone number" (a code by text) or "Sign in with Apple", through Clerk.
- No passwords, no email.

## Carrying over

- On first sign-in, these move to your account: your name, birthday and places (ONB-23 to ONB-28); the circles you started, with their names, colors, logos and header photos; and your nudge and notification settings.
- Your Archive, Daily 5 picks, check-in answers, plans, the nudge log, your own starters and where you placed people stay on this device (ADR 0002 decision 5).
- If you sign in on a second device, it gets what's in your account, not what's on the first device.

## Invites

- Opening an invite link signed out shows the circle and who invited you, with "Join ‹circle›". Joining asks you to sign in, then joins (`docs/specs/group-invites-backend.md`).
- Today's fake links that carry the circle in the address (ONB-19 to ONB-22) are replaced by real invite tokens.

## Your profile

- Your name and photo come from your account (`GET`/`PUT /api/me/profile`, PR #53) everywhere the app says "you" today.

## Your data

- In Me: "Download my data" (everything the server holds about you) and "Delete my account", which removes your rows and stored photos (ADR 0001 decision 7). Both say exactly what they cover.
- Sign out.
