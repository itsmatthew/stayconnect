// The step-by-step guides (docs/specs/photo-sources.md, SRC-3). Every step comes from the service's own help page, linked in
// `checked`: when one of them changes its menus, read that page again, fix the words here and move the date.

import type { SourceId } from "./types";

export type Step = { text: string; /** A site to open for this step. */ link?: { label: string; href: string }; /** Smaller words under it. */ more?: string };
export type ExportGuide = { name: string; lead: string; hint: string; wait: string; steps: readonly Step[]; tips: readonly string[]; checked: { on: string; help: string } };

export const SOURCE_IDS = ["snapchat", "google", "facebook", "instagram"] as const satisfies readonly SourceId[];
export const OTHER_IDS = ["google", "facebook", "instagram"] as const satisfies readonly SourceId[];

const META_MORE = "It may say Accounts Center instead of Meta Account. It’s the same place.";
const META_CHOICES = "Then make these choices: only your posts, All time for the dates, JSON for the format, High for media quality.";
const META_JSON = "JSON matters: it’s the only format that tells us when each photo is from.";
const META_POSTED = "The dates are when you posted each photo.";

export const EXPORT_GUIDES: Record<SourceId, ExportGuide> = {
  snapchat: {
    name: "Snap Memories",
    hint: "Every photo you saved in Snapchat, back in your five a day.",
    lead: "Snapchat packs up your Memories and emails you. It’s free.",
    wait: "2 minutes to ask. Snapchat aims to send it within 7 days, and big ones can take longer.",
    steps: [
      { text: "Log in to Snapchat’s website and tap My Data.", link: { label: "Open accounts.snapchat.com", href: "https://accounts.snapchat.com" }, more: "Or in the Snapchat app: your profile, the gear at the top, then My Data." },
      { text: "Turn on “Export your Memories”, then tap “Request Only Memories”." },
      { text: "Choose the widest dates it offers, so you get all of them." },
      { text: "Check that your email is right, then tap Submit. That’s it for today." },
      { text: "When the email comes, open its link. Tap “See exports”, then Download.", more: "If there’s more than one file, download every one." },
      { text: "Come back here and add the files. No need to unzip them." },
    ],
    tips: ["Captions and stickers you added don’t come over yet, just the photo.", "If the download won’t finish on your phone, Snapchat suggests using a computer. Then send the files to your phone."],
    checked: { on: "Dec 29, 2026", help: "https://help.snapchat.com/hc/en-us/articles/7012305371156-How-do-I-download-my-data-from-Snapchat" },
  },
  google: {
    name: "Google Photos",
    hint: "Your whole Google Photos library.",
    lead: "Google packs up your photos and emails you a link.",
    wait: "3 minutes to ask. Most people get the link the same day. It works for about 7 days.",
    steps: [
      { text: "Open Google Takeout and sign in.", link: { label: "Open takeout.google.com", href: "https://takeout.google.com" } },
      { text: "Uncheck everything except Google Photos, then tap “Next step”." },
      { text: "Choose “Send download link via email”, “One-time archive” and “Zip files”. Leave the size as it is.", more: "Lots of photos come as several files." },
      { text: "Tap “Create export”. That’s it for today." },
      { text: "When the email comes, open its link and download every file." },
      { text: "Come back here and add the files, all of them at once. No need to unzip them." },
    ],
    tips: ["Google suggests downloading these on a computer. Then send the files to your phone."],
    checked: { on: "Dec 29, 2026", help: "https://support.google.com/accounts/answer/3024190" },
  },
  facebook: {
    name: "Facebook",
    hint: "The photos you’ve posted.",
    lead: "Facebook packs up what you’ve posted and emails you.",
    wait: "3 minutes to ask, then a wait. Once it’s ready you have 4 days to download it.",
    steps: [
      { text: "Open Facebook. Tap your profile picture, “Settings & privacy”, then Settings.", link: { label: "Open facebook.com", href: "https://www.facebook.com" } },
      { text: "Tap Meta Account, then “Your information and permissions”.", more: META_MORE },
      { text: "Tap “Export your information”, then “Create export”. Pick your profile, then “Export to device”." },
      { text: META_CHOICES, more: META_JSON },
      { text: "Tap “Start export”. That’s it for today." },
      { text: "When Facebook tells you it’s ready, go back to “Export your information” and download it from “Available downloads”." },
      { text: "Come back here and add the files. No need to unzip them." },
    ],
    tips: [META_POSTED],
    checked: { on: "Dec 29, 2026", help: "https://www.facebook.com/help/212802592074644" },
  },
  instagram: {
    name: "Instagram",
    hint: "The photos you’ve posted.",
    lead: "Instagram packs up what you’ve posted and emails you.",
    wait: "3 minutes to ask. Instagram says it can take up to 30 days. Once it’s ready you have 4 days to download it.",
    steps: [
      { text: "Open Instagram and go to Settings.", link: { label: "Open instagram.com", href: "https://www.instagram.com" }, more: "On a computer: More at the bottom left, then Settings. In the app: your profile, then the three lines." },
      { text: "Tap Meta Account, then “Your information and permissions”.", more: META_MORE },
      { text: "Tap “Export your information”, then “Create export”. Pick your profile, tap Next, then “Export to device”." },
      { text: META_CHOICES, more: META_JSON },
      { text: "Tap “Start export”. That’s it for today." },
      { text: "When Instagram tells you it’s ready, go back to “Export your information” and download it from “Available downloads”." },
      { text: "Come back here and add the files. No need to unzip them." },
    ],
    tips: [META_POSTED],
    checked: { on: "Dec 29, 2026", help: "https://help.instagram.com/181231772500920" },
  },
};

export type FamilyWay = { id: string; name: string; hint: string; steps: readonly Step[]; tip?: string; help: string };

const THEN_CHOOSE: Step = { text: "Tap “Choose photos” below and pick them." };

/** Getting the family's photos onto the phone you use Now & Then on. */
export const FAMILY_WAYS: readonly FamilyWay[] = [
  {
    id: "airdrop",
    name: "From a Mac to an iPhone",
    hint: "The quickest. About 5 minutes.",
    steps: [
      { text: "Turn on Wi-Fi and Bluetooth on both, and keep them close together." },
      { text: "On your iPhone, open Control Center. Touch and hold the group of buttons at the top left, tap AirDrop, then “Everyone for 10 Minutes”." },
      { text: "On the Mac, open Photos and select the ones you want.", more: "Hold Command and click to choose several. A hundred or so at a time is easiest." },
      { text: "Click the Share button at the top, then AirDrop, then your iPhone." },
      { text: "Tap Accept on your iPhone. They’ll be in your Photos app." },
      THEN_CHOOSE,
    ],
    help: "https://support.apple.com/guide/mac-help/mh35868/mac",
  },
  {
    id: "google",
    name: "From Windows, or to an Android phone",
    hint: "Uses Google Photos, which is free to start.",
    steps: [
      { text: "On the family computer, open photos.google.com and sign in with your own Google account." },
      { text: "At the top right, click “Create and add photos”, then “Import photos”." },
      { text: "Find the photos, select them and click Open.", more: "On Windows they’re usually in the Pictures folder. Sign out when it’s done if you share the computer." },
      { text: "On your phone, open the Google Photos app with the same account." },
      { text: "Open a photo you love, tap More (the dots), then Download. Do that for each one." },
      THEN_CHOOSE,
    ],
    tip: "They count toward your Google storage.",
    help: "https://support.google.com/photos/answer/6193313",
  },
  {
    id: "album",
    name: "Someone else has them",
    hint: "Ask for a shared album, iPhone to iPhone.",
    steps: [
      { text: "Ask them to open Photos on their iPhone, tap Collections, then Shared Albums.", more: "If it isn’t there: Settings, their name, iCloud, Photos, then turn on Shared Albums." },
      { text: "They tap +, name the album, pick the photos, invite you and tap Done." },
      { text: "Open the invitation on your iPhone." },
      { text: "Open a photo you love, tap Share, then Save Image. Do that for each one." },
      THEN_CHOOSE,
    ],
    help: "https://support.apple.com/en-us/108314",
  },
];
export const FAMILY_CHECKED = "Dec 29, 2026";
