# 0003. Photo sources, and photos you bring over for yourself

Status: Proposed. Amends ADR 0001 decision 1.

## Context

Daily 5 only works if it has your old photos, and most people's old photos aren't on their phone. They're on a
family computer, in Snapchat Memories, in Google Photos, or in Facebook and Instagram. Today Daily 5 has two pools,
"My photos" and "Family folder", that you fill by picking photos or a folder in this browser (D5-2, D5-14). Almost
nobody will find their way to a Snapchat export or a parent's Pictures folder alone, so the setup has to be guided,
short, and clear about why it matters.

Snapchat now gives 5 GB of Memories free and charges beyond that (from $1.99 a month for 100 GB, as of December
2026). Its "My Data" export is free. Many people will be looking for somewhere to keep their Memories, and a
place where they come back as five old photos a day is a good answer.

ADR 0001 decision 1 says only a photo you send leaves the device. A family computer is a different device from your
phone, so its photos can't reach Daily 5 on your phone unless they're uploaded, or unless you move them yourself.

## Decision

1. **Guided sources.** Daily 5 has a "Your photo sources" setup with a guide for each source: your phone's photos,
   the family computer, Snapchat Memories, Google Photos (Takeout) and Facebook / Instagram ("Download your
   information"). Each guide is a few numbered steps in plain words, with pictures, says how long it takes
   (including "Snapchat emails you, sometimes days later"), and ends in one button that adds the photos.
2. **Exports are read on the device.** You hand the app the zip files the service gave you, all parts at once if
   there are several, and it reads the photos and their dates out of them in the browser. Nobody has to unzip
   anything. Nothing from an export is uploaded. Videos are skipped for now.
3. **Family computer: two ways, the easy one first.**
   - **"Bring them to my phone" (the main way).** Open Now & Then on that computer, sign in (ADR 0002), pick its
     Pictures folder. The app brings over a random sample, up to 1,000 photos as small copies (about 1,000 px, ~100 KB each), to your account,
     privately, and your phone's Daily 5 uses them. "Bring over more" picks a new sample, and its own button removes
     them from the server. This **amends ADR 0001 decision 1**: photos leave a device when you send them to someone,
     *or* when you bring them over for yourself. Brought-over photos are visible only to you, never shown to
     anyone else, never used for anything but your Daily 5, and deleted with the source or your account.
   - **"Use a shared album" (the other way).** A guide to putting them in an iCloud or Google shared album or a
     folder your phone can open, then adding that on your phone. Nothing is uploaded by us.
4. **Asking, without nagging.** The first time you open Daily 5 with few photos, a setup card leads with why: most
   of your best memories aren't on this phone. One gentle reminder comes about a week later if you've still added
   only a few photos, and never again after that (`docs/principles.md`: offer, never demand).
5. **Pools.** Sources feed the existing pools: the phone, Snapchat, Google and Facebook / Instagram go to "My
   photos", and the family computer goes to "Family folder", so the 3 + 2 split (D5-6) still holds. Each photo
   remembers its source, so a source can be removed with all its photos.
6. **Device storage.** An export can hold tens of thousands of photos. Up to 1,000 come in at a time, picked at random,
   stored as today (D5-3); adding the same files again brings in more.
7. **Four options** (Jackson, December 2026): My photos, Family folder, Snap Memories and Other, with Google Photos, Facebook
   and Instagram inside Other.

## Alternatives

- **Shared album only.** Keeps ADR 0001 untouched, but it's eight to ten steps across two devices and two services,
  and most people would stop halfway. Kept as the second way.
- **Daily 5 only on the family computer.** No upload, but your phone, where you'd actually send a memory, never
  sees those photos.
- **Uploading everything from the family computer.** Simplest to explain, but tens of thousands of photos is
  gigabytes per person (Vercel Blob Hobby stops working past 1 GB). A sample covers years of Daily 5 at two family
  photos a day.
- **Connecting to Google Photos or Snapchat directly (their APIs).** Neither offers general read access to someone's
  whole library for an app like ours, and it would mean holding tokens to people's accounts. Exports are theirs
  to hand over.

## Consequences

- The privacy page (epic #61) says plainly that brought-over family photos are stored privately for you, how many,
  and how to remove them.
- Brought-over photos need the photo epic (#64) and accounts (#62); the export readers and guides need neither and
  can be built now.
- `src/app/intro/daily5/CLAUDE.md` ("Photos never leave the browser") changes once "Bring them to my phone" ships.
- The guides' steps depend on other companies' menus, which change. Each guide records when it was last checked, and
  the Snapchat steps are checked against Snapchat's own help page before they ship.
- Storage cost: 1,000 photos at about 100 KB each is about 100 MB per person who uses it (ADR 0001 cost notes).
