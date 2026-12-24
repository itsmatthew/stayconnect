# Photo sources — TODO

> **Status: TODO, not built.** The plan from `docs/adr/0003-photo-sources.md`. Nothing here exists in the app yet, there are no tests for it, and the rows carry no spec IDs. When a branch builds a part, its items become numbered rows (`SRC-1`, …) with a failing test, in the same PR as the code. Today's pools and pickers are `docs/specs/daily5.md` (D5-2, D5-14).

## Why it's asked

- The first time you open Daily 5 with fewer than about 50 photos, a card sits above the polaroids: "Most of your best memories aren't on this phone." with a line on why ("The family computer, Snapchat, old albums. Bring them in once, and Daily 5 finds them for you.") and "Add your photos". It stays until you've added a source or close it.
- One reminder, about a week later, if you still have only a few photos. Never again after that.
- Wording TODO(design).

## Your photo sources

A screen, reached from the card and from Daily 5's pools, listing each source with what it is, how long it takes, and whether it's set up ("1,240 photos · added Dec 21"):

| Source | Goes to | What you do |
| --- | --- | --- |
| This phone's photos | My photos | Pick photos (the guide shows how to select many at once). The iPhone app later reads the camera roll directly. |
| Family computer | Family folder | "Bring them to my phone" or "Use a shared album" (below). |
| Snapchat Memories | My photos | Export from Snapchat, then add the zip files. |
| Google Photos | My photos | Google Takeout, then add the zip files. |
| Facebook / Instagram | My photos | "Download your information", then add the zip files. |

Each source can be removed, with all its photos.

## Guides

- Each guide is a few numbered steps in plain words with pictures, says how long it takes, and ends in one button.
- Waiting steps say so: "Snapchat emails you a link when it's ready. That can take a few days." With the app open on that day, a gentle note can remind you (only if you asked: "Remind me in 2 days").
- Each guide records when its steps were last checked against the service's own help pages.
- **Snapchat** (to check against Snapchat's help before shipping): Settings → My Data → turn on "Export your Memories" → All time → Submit → open the email → download every part (big libraries come as several zips of about 2 GB) → add them all here at once.

## Reading exports

- You add the zip files as they came; the app reads them in the browser. Nothing is unzipped by you and nothing is uploaded.
- Photos only (jpg, png, heic where the browser can read it); videos are skipped and counted ("312 videos skipped").
- A photo's date: its EXIF date (D5-4), else the date in the export's own records (Snapchat's and Google's JSON), else the file's date, marked `fileDated`.
- Up to 2,000 photos per source are kept on the device, picked at random; "Bring in more" picks again. Duplicates are skipped (D5-2).

## Family computer

- **Bring them to my phone** (needs sign-in, `docs/specs/accounts.md`): on that computer, open Now & Then, sign in, "Add this computer's photos", pick the Pictures folder (the guide shows where it is on Windows and on a Mac). Up to 1,000 photos, picked at random, go to your account as small private copies. Your phone's Family folder gets them. "Bring over more" picks again; "Remove from my account" deletes them from the server. Only you ever see them.
- **Use a shared album**: a guide for an iCloud shared album and for a Google Photos shared album, ending with adding it on your phone like any source. Nothing is uploaded by us.
