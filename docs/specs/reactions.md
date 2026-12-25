# Reactions

React to a friend with your face instead of a like: no counts to chase, no emoji, just who and how they looked. From the designer's group chat (`design-ref/project/Chat.dc.html`). In shared circles only (`docs/specs/shared-circles.md`), since a reaction has to reach someone. The server's side: `docs/specs/reactions-backend.md`. Code: `src/components/messages/reactions.tsx`, `src/app/intro/messages/react-client.tsx`, `src/app/intro/camera/`. Tests: `tests/shared/reactions.test.tsx`.

| ID | Rule |
| --- | --- |
| RX-10 | **The two-second camera.** A round live picture; a red ring closes around it for two seconds, then it's taken. No retakes. Counting starts only once you can see yourself, never while the phone is asking permission. Closing it, or leaving the app, stops it, takes nothing and turns the camera off. The picture is the square around the circle, so nothing much is sent that wasn't on screen. With the camera refused or missing, it says so. |
| RX-11 | **Reacting.** Tapping a message or photo that everyone has opens the tray: "Reacting to “‹message›”", "Catch your face" (front camera), "Your faces" and "‹Circle› classics". Choosing one sends it: "Sending your reaction…", then it lands on the message. If it fails: "Your reaction didn’t send. Tap the message to try again." While the camera is on: "Only ‹Circle› can see it, for 60 days." |
| RX-12 | **Seeing them.** Up to four sit on the message's corner, a red dot on those caught live. Tapping them fans them all out with names, "CAUGHT LIVE" on those that were, and "React too"; on yours, "React again" replaces it and "Take yours back" removes it. |
| RX-13 | **Your faces.** Every face you catch is kept, and you can add photos of yourself: the newest 11, on this device only, apart for each account. Used again, a face isn't marked as caught live. "Take one out" removes it. |
| RX-14 | **Classics.** The circle's inside jokes. Everyone in it can use them, add to them and take them out. |

The design says a caught face "can’t be saved or forwarded". Anyone can take a screenshot, so the app says who can see it and for how long instead.

TODO(re-evaluate when the design's "Getting a Daily 5" is built): a friend's Daily 5 opening big, with "React" and "Save it".
