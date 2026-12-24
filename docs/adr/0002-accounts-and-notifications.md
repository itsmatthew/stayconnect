# 0002. Accounts, sign-in and notifications

Status: Proposed

## Context

Everything in `/intro` still lives on one device (46 `TODO(server)` markers). The server core from ADR 0001 is
built (groups, invites, membership, memories, with HTTP routes), but no screen calls it, and `/intro` never asks
anyone to sign in. Two things block friends from really using the app together:

1. There are no accounts in the app, so nothing can be sent to anyone.
2. Nudges only show when the app is open. The psych lab's feedback is that the reminders and encouragement to
   reach out are the product's strongest part (`docs/principles.md`, rule 1), so they have to reach people when the
   app is closed.

This ADR records when people sign in, how, what stays on the device, and how notifications work. It builds on
ADR 0001 and changes none of it.

## Decision

### Sign-in

1. **Sign in the first time you do something with another person.** Trying the app alone never asks: the intro,
   the questions, Daily 5 on your own photos, the Archive, your circle, plans and the Sunday check-in all work
   signed out. The first time you send an invite, join from one, or send a memory, gift, mail drop or message, a
   sign-in sheet comes first, and what you were doing carries on after it.
2. **Phone number or Sign in with Apple**, through Clerk. Phone fits how people invite friends (by number, from
   their contacts), and Apple sign-in is required on the App Store once we offer any other sign-in method.
   No passwords and no email sign-in.
3. **What you made signed out carries over.** On first sign-in, your name, birthday and places (ONB-23 to ONB-28),
   the circles you started, their names, colors and logos, and your nudge settings move to your account. Nothing is
   uploaded before then.
4. **Opening an invite link doesn't need an account to look.** The join screen shows the circle and who invited you
   (ADR 0001 decision 8). Joining asks you to sign in.

### What stays on the device, even with an account

5. Kept on the device and never sent: the camera roll, Daily 5 picks, face detection and the Archive (ADR 0001
   decision 1); your Sunday check-in answers (NUDGE-13); your plans (`docs/specs/plans.md`); who each nudge picked
   and the nudge log; your own starters (NUDGE-19); where you placed people in your circle (nest, branches, bloom).
   These are about you, and the server doesn't need them to deliver anything. Losing your phone loses them; that is
   the cost of keeping them private, and the app says so in the privacy page.

### Notifications

6. **What notifies you**, each with its own switch in Me (all on at first):
   - reach-out nudges (every 10 to 15 days, NUDGE-8)
   - the Sunday check-in (NUDGE-13)
   - new chats from people and circles
   - a memory, gift or mail drop arrived, or someone replied to your memory
   - a birthday in your circle, a week ahead (MAILBOX-11)
   - someone joined your circle
7. **The server learns as little as it can.**
   - **Nudges:** the device works out when the next one is due and tells the server only that time. The server
     sends "Time to reach out" then; the app picks the people when you open it (NUDGE-9). The server never knows who
     a nudge was about.
   - **The Sunday check-in** is sent at Sunday 6 pm your local time, saying only that it's time. Your answer never
     leaves the device.
   - **Birthdays** are shared with the people in your circles. That is what the onboarding question is for, and the
     question says so.
8. **On the lock screen, a notification names who, not what.** "Maya sent you a memory", "New message in Madrid
   Crew". Message text and photos aren't shown until you open the app. (A setting to show previews can come later.)
9. **Never guilt.** No unread counts on the icon, no "you haven't opened the app in a while", no "Maya is waiting",
   no streaks. Quiet hours (NUDGE-5) hold back every type except new chats and arrivals, which wait until 9 am too
   while quiet hours are on.
10. **How notifications are sent.**
    - **Web (now):** Web Push. On iPhone this works only after "Add to Home Screen" (iOS 16.4+), so the friends
      round tells people to do that.
    - **iPhone app (later):** Expo push notifications (APNs).
    - Both are sent from one server module that takes a person and a notification type, so screens never care which
      one is used.
11. **Asking for permission.** The phone's own permission prompt is shown only after the nudges step of the
    questions (ONB-27), when you tap "Turn on nudges", never when the app first opens.

## Alternatives

- **Sign in at the start.** Simple, but it puts a wall in front of people before they know what the app is.
  Rejected.
- **Sign in only when sending an invite.** Joining from an invite and sending a memory also need an account, so
  this would still need the broader rule. Folded into decision 1.
- **Email magic links.** No SMS cost, but people invite friends by number, and email adds a mailbox step.
- **Server-side nudge picking.** It would let the server choose the people, but it would have to know who you talk to
  and how often. Rejected under `docs/principles.md`: what we learn about someone stays with them.
- **Notification previews on by default.** More convenient, but they show private messages on a lock screen.

## Consequences

- **Cost:** phone sign-in is not on Clerk's free plan (ADR 0001, checked 2026-10-23), and each text costs money.
  Check current pricing before turning it on. Sign in with Apple needs an Apple Developer account ($99 a year).
- The app needs a sign-in sheet, a "carry over" step, a push-subscription table, a sender module, and scheduled jobs
  for nudge times, Sunday check-ins and birthdays (Vercel Cron), next to ADR 0001's 60-day cleanup job.
- Settings for each notification type join "Nudges & check-ins" in Me.
- `docs/specs/nudges.md` ("nudges as phone notifications") and the onboarding nudge step point here.
- Before friends can send each other anything: terms, a privacy policy, a minimum age and report-and-block
  (ADR 0001 consequences).
