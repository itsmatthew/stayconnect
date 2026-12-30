# Photo sources

Where Daily 5's photos come from beyond the camera roll: Snap Memories, Google Photos, Facebook, Instagram, and the family's
computer. The why is `docs/adr/0003-photo-sources.md`; the pools themselves are `docs/specs/daily5.md` (D5-2, D5-14).
Tests: `tests/daily5/photo-sources.test.tsx`, `tests/daily5/export-photos.test.ts`.

| ID | Behaviour |
|----|-----------|
| SRC-1 | **Four options.** Below the polaroids, in this order: My photos, Family folder, Snap Memories, Other. My photos and Family folder keep their pickers (D5-2). Snap Memories has its photo count and "Show me how" ("Add more" once it has photos). |
| SRC-2 | **Other.** "See all" opens Google Photos, Facebook and Instagram, each with its photo count or "Show me how". Closed, it shows their total. |
| SRC-3 | **Guides.** Each opens a sheet: what happens, how long it takes, numbered steps in plain words with a link to the service, then "Add my files" (any number of `.zip`) and, smaller, "They’re already unzipped into a folder" (Safari on a Mac unzips by itself). It says to do this on the device you use Now & Then on, because the photos stay there. Every step comes from the service's own help page, which is linked with the date it was last checked. While adding, it says how far along it is; then what happened (SRC-7). |
| SRC-4 | **Read on the device.** Zips are read as they came, every part together, without loading a whole one into memory; zip64 (over 4 GB) works. Nothing is uploaded. A file that isn't a zip, or was cut off, is counted as one that couldn't be opened, and the rest still go in. |
| SRC-5 | **What goes in.** Photos only, into the My photos pool (so the 3 + 2 split holds, D5-6), remembering their source and counted under it, not under My photos. At most 1,000 at a time, picked at random; adding the same files again brings in more, never the same photo twice (same name and size). Left out: videos, Snapchat's caption layers (`-overlay`), the trash, and photos from messages, which other people may have sent. The browser is asked to keep the photos when the device runs low. |
| SRC-6 | **Real dates only.** A photo's date comes from the export: the day in Snapchat's file name, Google's record beside each photo (`photoTakenTime`, also when it's in another part or its name was cut), or Facebook and Instagram's JSON list (when it was posted); else its EXIF (D5-4). A zip's own dates are the day the export was made, so they're never used: a photo with no real date is left out and counted. |
| SRC-7 | **What happened, plainly.** How many were added, how many are left to bring in, and how many were left out and why. Special cases: already have them all; no photos in there; Facebook or Instagram without JSON ("choose JSON as the format"); the device is out of room (it stops, keeping what it added). |
| SRC-8 | **Family photos.** Family folder's "Show me how" asks where they are: a Mac to an iPhone (AirDrop), Windows or an Android phone (your own Google Photos), or someone else has them (an iCloud shared album). Each has its steps and ends in "Choose photos", which adds to Family folder. It says that photos chosen on the family computer itself stay on that computer. |
| SRC-9 | **Asking once.** With fewer than 50 photos, a card above the polaroids says "Some of your best memories aren’t in your camera roll.", and "Add your photos" goes to the four options. Closing it is for good. |

Not checked against a real export yet: the layouts come from the services' help pages and other people's tools.
`TODO(re-evaluate when someone has a real export of each): run it through readExport and fix what differs.`

## Not built — TODO

- **Bring them to my phone** (needs sign-in and photo storage on): open Now & Then on the family computer, sign in, pick the Pictures folder; up to 1,000 small private copies go to your account for your phone's Family folder, and one button removes them. Until then SRC-8 is how photos get across.
- **Removing a source** with all its photos. Chats and the day's five point at photos on the device, so they need to survive it.
- **Snapchat captions and stickers** (the `-overlay` layer) drawn onto the photo.
- **One reminder** about a week later if there are still only a few photos, and "Remind me in 2 days" while waiting for an export.
- Pictures in the guides. TODO(design): the four options, the card and the guides aren't in the designer's files.
