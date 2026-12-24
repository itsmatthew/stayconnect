# Notifications — TODO

> **Status: TODO, not built.** The plan from `docs/adr/0002-accounts-and-notifications.md`. Nothing here exists in the app yet, there are no tests for it, and the rows carry no spec IDs. When a branch builds a part, its items become numbered rows (`NOTE-1`, …) with a failing test, in the same PR as the code.

Today nudges and the Sunday check-in only show when the app is open (`docs/specs/nudges.md`). This adds phone notifications. They need an account (`docs/specs/accounts.md`), except where a device can schedule its own.

## What notifies you

Each type has its own switch in "Nudges & check-ins" in Me, all on at first:

| Type | When | Lock-screen text (TODO(design)) |
| --- | --- | --- |
| Reach-out nudge | Every 10 to 15 days at a random time (NUDGE-8) | "Time to reach out. Three people came to mind." |
| Sunday check-in | Sundays from 6 pm local (NUDGE-13) | "How was your week, really?" |
| Chats | A new message from a person or a circle | "‹Name› sent a message", "New message in ‹circle›" |
| Something arrived | A memory, gift or mail drop for you, or a reply to your memory | "‹Name› sent you a memory" |
| Birthdays | A week before a birthday in your circle (MAILBOX-11) | "‹Name›'s birthday is next ‹day›" |
| Joined | Someone joined your circle from your invite | "‹Name› joined ‹circle›" |

## Rules

- Lock-screen text names who, never what: no message text, no photos.
- Quiet hours (NUDGE-5) hold back every type until 9 am.
- Chats from one person or circle are grouped: one notification per chat while you haven't opened it.
- Never: unread counts on the app icon, "we miss you", "‹name› is waiting", streaks, or anything about how often you use the app (`docs/principles.md`).
- For nudges the server only knows when one is due, never who it's about (ADR 0002 decision 7).
- Tapping a notification opens the right place: the nudge sheet, the check-in, the chat, the mailbox or gift, the circle.

## Permission

- The phone's permission prompt comes only from "Turn on nudges" in the questions (ONB-27), or from turning a type on in Me. Never when the app first opens.
- If permission is denied, nudges still show when you open the app, as today, and Me says how to allow notifications in the phone's settings.

## How it's sent

- Web: Web Push. On iPhone this needs the site added to the Home Screen (iOS 16.4+); the app tells you that at the permission step.
- iPhone app (later): Expo push notifications.
- One server module sends to a person by type, whichever way they're subscribed. Scheduled jobs (Vercel Cron) send due nudges, Sunday check-ins and birthday notes.
