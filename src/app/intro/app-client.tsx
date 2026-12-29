"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { NavLabel } from "@/components/home/main-nav";
import { defaultData, type AppData } from "./app-data";
import { ArchiveClient } from "./archive/archive-client";
import { ARCHIVE_DB, openArchiveStore, type ArchiveStore } from "./archive/archive-store";
import { useCircle } from "./circle/use-circle";
import type { ColorOverrideStore } from "./colors/color-overrides";
import { withViewerColors } from "./colors/group-colors";
import { localColorOverrideStore } from "./colors/local-color-overrides";
import { useColorOverrides } from "./colors/use-color-overrides";
import { Daily5Client } from "./daily5/daily5-client";
import { detectFaces } from "./daily5/face-detector";
import { browserCamera, type Camera } from "./camera/camera";
import { openPhotoStore, type PhotoStore } from "./daily5/photo-store";
import type { GiftEvents } from "./gifts/gift-events";
import type { GiftStore } from "./gifts/gift-store";
import type { GiftDelivery } from "./gifts/gift-delivery";
import type { GiftDeps } from "./gifts/use-gift-maker";
import { browserShare } from "./mail/browser-share";
import type { Directory } from "./mail/directory";
import type { FindMeSetting } from "./mail/find-me";
import { localFindMe } from "./mail/local-find-me";
import { localMailboxSetting } from "./mail/local-mailbox-setting";
import { welcomeDue, type InboxStore } from "./mail/inbox";
import { localInbox } from "./mail/local-inbox";
import { useInbox } from "./mail/use-inbox";
import { localInvites, localMail } from "./mail/local-mail";
import type { Mail, Share } from "./mail/mail";
import type { MailboxSetting } from "./mail/mailbox-setting";
import { localGiftDelivery } from "./gifts/local-gift-delivery";
import { localGiftEvents } from "./gifts/local-gift-events";
import { localPayment } from "./gifts/local-payment";
import { betaPayment, type PaymentService } from "./gifts/payment";
import { localGiftStore } from "./gifts/local-gift-store";
import { localReceived } from "./gifts/local-received";
import type { ReceivedGiftStore } from "./gifts/received";
import { useGiftPopups } from "./gifts/received-client";
import { birthdayFor } from "./mail/birthdays";
import { dayKey } from "./gifts/gift";
import { useReceived } from "./gifts/use-received";
import { AppShown } from "./app-shown";
import { validateGroupName, withGroupNames, type GroupNameStore } from "./group-names/group-names";
import { localGroupNameStore } from "./group-names/local-group-names";
import { useGroupNames } from "./group-names/use-group-names";
import { HomeClient } from "./home-client";
import { MeClient } from "./me/me-client";
import { conversationId, ME } from "./messages/conversations";
import { openFaceStore, type FaceStore } from "./messages/face-store";
import { MessagesClient } from "./messages/messages-client";
import { ORNAMENT_DB, openOrnamentStore, type OrnamentStore } from "./ornaments/ornament-store";
import { FIRST, LAST, LOGO, canUndo, changedLine, ornamentKey, withOrnaments } from "./ornaments/ornaments";
import type { OrnamentControls } from "./ornaments/ornament-sheet-client";
import { useOrnaments } from "./ornaments/use-ornaments";
import { useChat } from "./messages/use-chat";
import { localCircleInvites } from "./onboarding/local-circle-invites";
import { localMyCircles } from "./onboarding/local-my-circles";
import { circleGroup, withMyCircles, type MyCircleStore } from "./onboarding/my-circles";
import { StartCircleClient, type CircleInvites, type NewCircle } from "./onboarding/start-circle-client";
import { TOUR_DELAY_MS, startTour, tourReducer, type TourState } from "./onboarding/tour";
import { TourClient } from "./onboarding/tour-client";
import { localProfile } from "./me/local-profile";
import { ME_PROFILE, type ProfileStore } from "./me/profile";
import type { ProfilePhotos } from "./me/me-client";
import { joinedCircle, readInvite, type InvitePayload } from "./onboarding/invite";
import { useMyCircles } from "./onboarding/use-my-circles";
import { recipientSections } from "./parties";
import { captureDate, cropSquare, downscale, type CropArea } from "./photo-file";
import { useBrowserFolders } from "./daily5/browser-folders";
import { localNudges } from "./nudges/local-nudges";
import { localPhotoAsk } from "./daily5/photo-ask";
import { localSendHistory, type SendHistoryStore } from "./daily5/reassure";
import { localPlans } from "./plans/local-plans";
import { duePlan, type Plan, type PlanStore } from "./plans/plans";
import { PlanHost, PlansClient } from "./plans/plans-client";
import { usePlans } from "./plans/use-plans";
import { checkInDue } from "./nudges/schedule";
import { NudgesHost, NudgesSettingsClient } from "./nudges/nudges-client";
import type { NudgeStore } from "./nudges/state";
import { useNudges } from "./nudges/use-nudges";
import type { FolderAccess } from "./daily5/folders";
import { activeGoal, countdownTag } from "./profile/goals";
import { useGoals } from "./profile/use-goals";
import { shouldAsk, type AboutStore } from "./onboarding/about";
import { AboutClient } from "./onboarding/about-client";
import { localAbout } from "./onboarding/local-about";
import { useAbout } from "./onboarding/use-about";
import { JoinClient } from "./shared/join-client";
import { GiftToast } from "@/components/daily5/gift-toast";
import { giftGroups, isInviteToken, photoGroups, problemOf, type SharedService } from "./shared/shared-circles";
import { useSharedCircles } from "./shared/use-shared-circles";
import { inviteMessage } from "./onboarding/start-circle";
import type { ChatAction } from "./messages/conversations";

type AppClientProps = {
  initialTab?: NavLabel;
  /** Placeholder data or none, from the demo switch (docs/specs/demo.md). */
  data?: AppData;
  now?: () => number;
  openStore?: () => Promise<PhotoStore>;
  openArchive?: (name: string) => Promise<ArchiveStore>;
  openOrnaments?: (name: string) => Promise<OrnamentStore>;
  /** Where this viewer's own group colors are kept (docs/specs/group-colors.md, COLOR-8). */
  colorOverrides?: (storageSuffix: string) => ColorOverrideStore;
  /** Where renamed groups are saved (docs/specs/group-rename.md, RENAME-4). */
  groupNames?: (storageSuffix: string) => GroupNameStore;
  /** Where gifts are saved, and what's recorded about them (docs/specs/gifts.md, GIFT-9/11). */
  giftStore?: (storageSuffix: string) => GiftStore;
  giftEvents?: (storageSuffix: string) => GiftEvents;
  /** How gifts are paid for (GIFT-14). In production, until a real one exists, gifts are free during beta. */
  payment?: () => PaymentService;
  /** How gifts reach people (GIFT-15). */
  giftDelivery?: (storageSuffix: string) => GiftDelivery;
  /** The share sheet, for invite links (docs/specs/mail.md, MAIL-5). */
  share?: () => Share;
  /** Where mailbox drops go (MAIL-4). TODO(server): a fake. */
  mail?: (storageSuffix: string, directory: Directory) => Mail;
  /** "Let people find me by name" (MAIL-7). */
  findMe?: (storageSuffix: string) => FindMeSetting;
  /** "Who can drop in my mailbox" (MAIL-10). */
  mailboxSetting?: (storageSuffix: string) => MailboxSetting;
  /** Gifts you've received (docs/specs/gifts.md, GIFT-18). TODO(server): a fake. */
  received?: (storageSuffix: string) => ReceivedGiftStore;
  /** Your mailbox (docs/specs/mailbox.md). TODO(server): a fake. */
  inbox?: (storageSuffix: string) => InboxStore;
  hasFace?: (image: Blob) => Promise<boolean>;
  readCapture?: (f: File) => Promise<number | undefined>;
  decode?: (f: File) => Promise<Blob>;
  /** Remembered Daily 5 folders (docs/specs/daily5.md, D5-14); the browser's own, where it has them. */
  folders?: FolderAccess;
  /** Cuts a cropped square out of a photo (docs/specs/group-logo.md, LOGO-7). */
  crop?: (image: Blob, area: CropArea | undefined, max: number) => Promise<Blob>;
  /** Circles you started (docs/specs/onboarding.md, ONB-13). TODO(server): a fake. */
  myCircles?: (storageSuffix: string) => MyCircleStore;
  /** A new circle's invite link (ONB-11). TODO(server): a fake. */
  circleInvites?: () => CircleInvites;
  /** How long after "Go to my circle" the tour starts (ONB-14); tests skip the wait. */
  tourDelayMs?: number;
  /** Your profile's text on Me (docs/specs/me.md, ME-6 to ME-8). TODO(server): a fake. */
  profile?: (storageSuffix: string) => ProfileStore;
  /** Nudges & check-ins' settings and log (docs/specs/nudges.md, NUDGE-7). */
  nudgeStore?: (storageSuffix: string) => NudgeStore;
  /** How many photos you've sent from Daily 5, for the send sheet's line (D5-15). */
  sendHistory?: (storageSuffix: string) => SendHistoryStore;
  /** Your plans (docs/specs/plans.md). */
  planStore?: (storageSuffix: string) => PlanStore;
  /** The `invite=` an invite link opened the app with (ONB-19): read once, cleared once handled. Defaults to the address bar. */
  inviteLink?: InviteLink;
  /** Your answers to the onboarding questions (docs/specs/onboarding.md, ONB-23). TODO(server): a fake. */
  aboutStore?: (storageSuffix: string) => AboutStore;
  /** The camera, for a photo right now and for reactions (docs/specs/reactions.md). */
  camera?: Camera;
  /** "Your faces", kept apart for each account (RX-13). */
  openFaces?: (userId: string) => Promise<FaceStore>;
  /** Accounts and circles on the server (docs/specs/shared-circles.md). Without it, circles stay in this browser. */
  shared?: SharedService;
};

/** On Daily 5's send sheet once photos really leave the phone (SHARE-11). */
const PHOTO_TEXT = {
  privacy: "Only this photo leaves your phone, without its location. Everyone in the circle can see it for 60 days.",
  nobody: "Photos can go to a circle once a friend has joined.",
};

/** Work on a store that must finish before it closes. */
export type TrackStoreWork = <T>(work: Promise<T>) => Promise<T>;

/**
 * Opens a store once, closes it on unmount (or if it arrives after unmount). Work passed to `track` keeps it open
 * until that work settles, so a write started before unmount never hits a closed database.
 * TODO(re-evaluate when the stores move to the database): the photo, Archive, ornament and face stores are four databases,
 * and `useOrnaments` repeats this open/track/close guard; consolidate them.
 */
export type InviteLink = { read(): string | null; clear(): void };

/** The address bar's `invite=`, taken off it once handled, so a reload doesn't read it again (ONB-19). */
const addressInvite: InviteLink = {
  read: () => (typeof location === "undefined" ? null : new URL(location.href).searchParams.get("invite")),
  clear: () => {
    const url = new URL(location.href);
    if (!url.searchParams.has("invite")) return;
    url.searchParams.delete("invite");
    // Null state, as Next's docs do, so its router keeps the new address.
    history.replaceState(null, "", url);
  },
};

function useStore<T extends { close(): void }>(open: () => Promise<T>): [T | null, TrackStoreWork] {
  const [store, setStore] = useState<T | null>(null);
  const [inFlight] = useState(() => new Set<Promise<unknown>>());
  const [track] = useState(() => <W,>(work: Promise<W>) => {
    inFlight.add(work);
    work.finally(() => inFlight.delete(work)).catch(() => {});
    return work;
  });
  useEffect(() => {
    let opened: T | null = null;
    let live = true;
    open().then((s) => {
      opened = s;
      if (live) setStore(s);
      else s.close();
    });
    return () => {
      live = false;
      const s = opened;
      if (s) Promise.allSettled(inFlight).then(() => s.close());
    };
  }, [open, inFlight]);
  return [store, track];
}

/**
 * The app's tabs. Chats are shared so a Daily 5 send lands in Messages (and Your circle can read who's been close); your Archive posts are shared by Archive and Me.
 * Ornament changes are merged into the groups Home shows (docs/specs/home.md, HOME-15).
 */
export function AppClient({
  initialTab = "Circles",
  data = defaultData,
  now = Date.now,
  openStore = openPhotoStore,
  openArchive = openArchiveStore,
  openOrnaments = openOrnamentStore,
  colorOverrides = localColorOverrideStore,
  groupNames = localGroupNameStore,
  giftStore = localGiftStore,
  giftEvents = localGiftEvents,
  // TODO(mobile: Apple in-app purchase): a real PaymentService replaces both.
  payment = () => (process.env.NODE_ENV === "production" ? betaPayment() : localPayment()),
  giftDelivery = localGiftDelivery,
  share = () => browserShare,
  // Invite links go nowhere until issue #26's landing page exists, so production doesn't make them yet (MAIL-5).
  mail = (suffix, directory) => localMail(suffix, directory, localInvites(typeof location === "undefined" ? "" : location.origin), { invitesEnabled: process.env.NODE_ENV !== "production" }),
  findMe = localFindMe,
  mailboxSetting = localMailboxSetting,
  inbox = localInbox,
  received = localReceived,
  hasFace = detectFaces,
  readCapture = captureDate,
  decode = downscale,
  folders: givenFolders,
  crop = cropSquare,
  myCircles = localMyCircles,
  circleInvites = () => localCircleInvites(typeof location === "undefined" ? "" : location.origin),
  tourDelayMs = TOUR_DELAY_MS,
  profile = localProfile,
  nudgeStore = localNudges,
  sendHistory = localSendHistory,
  planStore = localPlans,
  inviteLink = addressInvite,
  aboutStore = localAbout,
  camera = browserCamera,
  openFaces = openFaceStore,
  shared,
}: AppClientProps) {
  const [tab, setTab] = useState<NavLabel>(initialTab);
  const browserFolderAccess = useBrowserFolders();
  const folders = givenFolders ?? browserFolderAccess;
  const [store, trackStoreWork] = useStore(openStore);
  const [openArchiveNamed] = useState(() => () => openArchive(ARCHIVE_DB + data.storageSuffix));
  const [archive, trackArchiveWork] = useStore(openArchiveNamed);
  const [openOrnamentsNamed] = useState(() => () => openOrnaments(ORNAMENT_DB + data.storageSuffix));
  const ornaments = useOrnaments(openOrnamentsNamed);
  const [overrides, setColorOverride] = useColorOverrides(colorOverrides(data.storageSuffix));
  const [paymentService] = useState(payment);
  const [shareService] = useState(share);
  const [mailService] = useState(() => mail(data.storageSuffix, data.directory));
  const [findMeSetting] = useState(() => findMe(data.storageSuffix));
  const [mailboxFrom] = useState(() => mailboxSetting(data.storageSuffix));
  const [inboxState, inboxDispatch, inboxLoaded] = useInbox(inbox(data.storageSuffix), () => data.mail(now()));
  const mine = useMyCircles(myCircles(data.storageSuffix));
  // What you told us when you joined (ONB-23): your name goes wherever "you" was (ONB-24).
  const [aboutSaved] = useState(() => aboutStore(data.storageSuffix));
  const about = useAbout(aboutSaved);
  const myName = about.about.name || data.senderName;
  const [chat, chatDispatch] = useChat(now, data.seedConversations, data.storageSuffix);
  /** Something to know about a photo that was sent, wherever you are now (SHARE-11). */
  const [notice, setNotice] = useState<string>();
  const live = useSharedCircles(shared, { store, onNotice: setNotice, name: myName, inMessages: tab === "Messages", chat, dispatch: chatDispatch });
  const account = shared?.account.status === "in" ? shared.account.userId : "";
  const myFaces = useCallback(() => openFaces(account), [openFaces, account]);
  const liveChat = (id: string) => id.startsWith("group:") && live.has(id.slice("group:".length));
  /** Text and photos for a shared circle go to the server too (SHARE-8, SHARE-11). */
  const dispatch = (a: ChatAction) => {
    if (a.type === "sendText" && liveChat(a.conversationId)) live.sendText(a);
    else if (a.type === "sendMemory" && liveChat(a.conversationId)) live.sendPhoto(a);
    else chatDispatch(a);
  };
  // Shared circles, then ones you started in this browser, wherever groups are (ONB-13).
  // TODO(re-evaluate when shared circles are on for everyone): offer to move this browser's circles to the server.
  const groups = useMemo(() => [...live.groups, ...withMyCircles(data.groups, mine.circles, circleGroup)], [live.groups, data.groups, mine.circles]);
  // Someone with no circles finds a welcome letter in their mailbox, once (docs/specs/onboarding.md, ONB-1).
  const welcome = inboxLoaded && mine.loaded && live.ready && welcomeDue(inboxState, groups.length);
  useEffect(() => {
    if (welcome) inboxDispatch({ type: "welcome", at: now() });
  }, [welcome, inboxDispatch, now]);
  const [names, saveGroupName] = useGroupNames(groupNames(data.storageSuffix));
  // Names and colors are applied once, here, so every screen shows the same ones (COLOR-9, RENAME-7).
  const viewerData = useMemo(() => ({ ...data, senderName: myName, groups: withViewerColors(withGroupNames(groups, names), overrides) }), [data, myName, groups, names, overrides]);
  const homeGroups = useMemo(() => withOrnaments(viewerData.groups, ornaments.state, ornaments.urls), [viewerData.groups, ornaments.state, ornaments.urls]);
  // Nothing is offered where it wouldn't arrive (SHARE-10, SHARE-11).
  // TODO(re-evaluate when gifts are built on the server): offer gifts to shared circles.
  const sendGroups = useMemo(() => giftGroups(homeGroups, live.groups), [homeGroups, live.groups]);
  const accounts = !!shared;
  const recipients = useMemo(() => recipientSections(photoGroups(homeGroups, accounts), data.friends), [homeGroups, accounts, data.friends]);
  const chatParties = useMemo(() => recipientSections(homeGroups, data.friends), [homeGroups, data.friends]);
  const nameOf = (id: string) => data.friends.find((f) => f.id === id)?.name;
  const [circle, circleDispatch] = useCircle(data.rings, data.storageSuffix);
  const gifts = useReceived(received(data.storageSuffix), () => data.gifts(now()), now);
  /** Me opens on the shelf when you come from "your gifts" or a kept gift (GIFT-21). */
  const [meOnShelf, setMeOnShelf] = useState(false);
  /** Your own copy of a group gift, landing on your shelf after Done (GIFT-23). */
  const [landing, setLanding] = useState<string>();
  // Waiting gifts pop up as the app opens, over whatever it opens on (GIFT-19).
  const shown = useContext(AppShown);
  const popups = useGiftPopups({ shown, loaded: gifts.loaded, list: gifts.list, open: gifts.open, viewerName: myName, now, onDone: () => showShelf() });
  const [goalSeed] = useState(() => data.goals(now()));
  /** Friend id → birthday. TODO(server/onboarding): asked when people join (MAILBOX-11). */
  const [birthdays] = useState(() => data.birthdays(now()));
  const [goals, dispatchGoal] = useGoals(goalSeed, data.storageSuffix);
  /** "Start a circle" is open (ONB-7); `letterAgain` reopens the welcome letter from its first step. */
  /** Starting a circle: from the welcome letter (ONB-7) or an outline tree on Home (HOME-24). */
  const [starting, setStarting] = useState<false | "letter" | "tree">(false);
  const [letterAgain, setLetterAgain] = useState(0);
  /** Home opens on this circle after "Go to my circle" (ONB-12). */
  const [focus, setFocus] = useState<string>();
  // The tour after "Go to my circle" (ONB-14): held here, since it moves between tabs.
  const [tour, setTour] = useState<TourState>(null);
  /** A tour to start: after "Go to my circle" at once, after an invite once the intro is over (ONB-22). */
  const [tourDue, setTourDue] = useState<{ n: number; joined?: string } | null>(null);
  /** The onboarding questions are up (ONB-23); the tour and everything that greets you wait for them. */
  const [asking, setAsking] = useState(false);
  const tourReady = !!tourDue && (!tourDue.joined || shown) && !asking;
  useEffect(() => {
    if (!tourDue || !tourReady) return;
    const id = setTimeout(() => setTour(startTour({ joined: tourDue.joined })), tourDelayMs);
    return () => clearTimeout(id);
  }, [tourDue, tourReady, tourDelayMs]);
  // An invite link (ONB-19 to ONB-21): join its circle once the saved circles and mailbox are read, so neither load overwrites it.
  const [inviteToken] = useState(() => inviteLink.read());
  const [invite] = useState(() => (inviteToken ? readInvite(inviteToken) : null));
  /** An invite to a shared circle, until it's taken or put off (SHARE-5). It stays in the address until then, so signing in can't lose it. */
  const [spot, setSpot] = useState(() => (shared && inviteToken && !invite && isInviteToken(inviteToken) ? inviteToken : null));
  const [inviteDone, setInviteDone] = useState(false);
  const [joining, setJoining] = useState<InvitePayload | null>(null);
  if (invite && !inviteDone && mine.loaded && inboxLoaded) {
    // Settled while rendering, as React suggests for state that follows other state.
    setInviteDone(true);
    setFocus(invite.id);
    if (!mine.circles.some((c) => c.id === invite.id)) {
      setJoining(invite);
      setTourDue({ n: 1, joined: invite.name });
    }
  }
  useEffect(() => {
    if (inviteDone) inviteLink.clear();
  }, [inviteDone, inviteLink]);
  const joined = useRef<string | null>(null);
  const addCircle = mine.add;
  useEffect(() => {
    if (!joining || joined.current === joining.id) return;
    joined.current = joining.id;
    addCircle(joinedCircle(joining, now()));
    inboxDispatch({ type: "welcome", at: now() });
  }, [joining, addCircle, inboxDispatch, now]);
  // A new person answers a few questions first, once the intro is over (ONB-23); `asking` holds until they're done.
  const ask = shown && mine.loaded && live.ready && shouldAsk({ loaded: about.loaded, about: about.about, hasCircles: groups.length > 0, invited: !!joining || !!spot });
  if (!asking && ask) setAsking(true);
  const spotShown = !!spot && shown && about.loaded && live.ready && !asking && !ask;
  const [inviteService] = useState(circleInvites);
  const [profileStore] = useState(() => profile(data.storageSuffix));
  const [nudgesSaved] = useState(() => nudgeStore(data.storageSuffix));
  const [photoAsk] = useState(() => localPhotoAsk(data.storageSuffix));
  const [sendsSaved] = useState(() => sendHistory(data.storageSuffix));
  const [plansSaved] = useState(() => planStore(data.storageSuffix));
  const plans = usePlans(plansSaved);
  const [plansOpen, setPlansOpen] = useState(false);
  const [planShown, setPlanShown] = useState<Plan | null>(null);
  const [nudgeShowing, setNudgeShowing] = useState(false);
  const nudges = useNudges(nudgesSaved);
  const [nudgeSettings, setNudgeSettings] = useState(false);
  const [checkInNow, setCheckInNow] = useState(0);
  /** A thread for Messages to open on arrival (CIRCLE-6). */
  const [openThread, setOpenThread] = useState<string | null>(null);

  // Your circles and friends, by conversation id, for plans (docs/specs/plans.md).
  const planPeople = useMemo(() => [...chatParties.closest, ...chatParties.others, ...chatParties.people], [chatParties]);
  const planName = (id: string) => planPeople.find((p) => p.id === id)?.name;
  const known = (id: string) => planName(id) !== undefined;
  // One thing at a time over Circles (NUDGE-8, PLAN-6): the check-in, then a day plan, then a reach-out nudge.
  const quiet = tab === "Circles" && shown && !asking && !popups.screen && !tour && !tourDue && !starting && !joining && !spot && !nudgeSettings && !plansOpen;
  const checkInWaiting = nudges.loaded && checkInDue(now(), nudges.state.settings, nudges.state.log);
  const planWaiting = plans.loaded ? duePlan(plans.state, now(), known) : undefined;
  if (!planShown && quiet && !nudgeShowing && !checkInWaiting && planWaiting) setPlanShown(planWaiting);
  const shownPlanId = planShown?.id;
  useEffect(() => {
    if (shownPlanId) plans.dispatch({ type: "shown", id: shownPlanId, at: now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per plan shown
  }, [shownPlanId]);

  const navigate = (to: NavLabel) => {
    setOpenThread(null);
    setMeOnShelf(false);
    setLanding(undefined);
    setTab(to);
  };
  const showShelf = () => {
    setOpenThread(null);
    setMeOnShelf(true);
    setTab("Me");
  };
  const nav = { current: tab, onNavigate: navigate, name: myName || undefined };
  const openConversation = (id: string) => {
    dispatch({ type: "open", conversationId: id, at: now() });
    setOpenThread(id);
    setTab("Messages");
  };
  const openChat = (friendId: string) => openConversation(conversationId("friend", friendId));

  // Shared by Home's trees and the group profile's "Edit" (HOME-14, GP-4).
  const ornamentControls: OrnamentControls = {
    lineOf: (groupId, index) => {
      const v = ornaments.state[ornamentKey(groupId, index)]?.current;
      return v && changedLine(v, nameOf, now());
    },
    canUndo: (groupId, index) => canUndo(ornaments.state, groupId, index),
    onSave: (groupId, index, edit) => void ornaments.change(groupId, index, edit, ME, now()),
    onUndo: (groupId, index) => void ornaments.undo(groupId, index),
    decode,
    crop,
  };
  /** A header photo, saved at once, downscaled, with its capture date (GP-12). The change starts now, so the store stays open while it's prepared. */
  const saveHeaderPhoto = (groupId: string, slot: "first" | "last", file: File) =>
    ornaments.change(
      groupId,
      slot === "first" ? FIRST : LAST,
      Promise.all([decode(file), readCapture(file)]).then(([image, takenAt]) => ({ image, caption: "", takenAt })),
      ME,
      now(),
    );
  const sharedInvites: CircleInvites = {
    create: async (c) => live.start(c.id, { name: c.name, colorId: c.colorId, logo: c.logo ?? "crest" }),
  };
  /** "Invite someone" on a shared circle you started (SHARE-9). */
  const inviteTo = (groupId: string) => {
    const g = homeGroups.find((x) => x.id === groupId);
    if (!g || !live.owns(groupId)) return undefined;
    return async () => {
      try {
        const how = await shareService.share({ url: await live.inviteLink(groupId), text: inviteMessage(g.name) });
        return how === "copied" ? "Link copied. Paste it to your friend." : how === "cancelled" ? "Your link is ready. Tap again to send it." : undefined;
      } catch (e) {
        return problemOf(e) === "gone" ? "You can’t invite people to this circle." : "That didn’t go through. Check your connection and try again.";
      }
    };
  };
  /** A circle you started: saved, its logo and header photos set, as you'd set them on its profile (ONB-13). */
  const makeCircle = ({ circle, logo, now: nowPhoto, then }: NewCircle) => {
    // A shared circle is already on the server, which also draws its logo for everyone (SHARE-4).
    if (shared) void live.refresh();
    else mine.add(circle);
    if (!shared) void ornaments.change(circle.id, LOGO, Promise.resolve({ image: logo, caption: "" }), ME, now());
    if (then) void saveHeaderPhoto(circle.id, "first", then);
    if (nowPhoto) void saveHeaderPhoto(circle.id, "last", nowPhoto);
  };
  /** Your profile's photos on Me, kept with the ornaments (ME-5, ME-8). */
  const profilePhotos: ProfilePhotos = {
    get: (slot) => {
      const v = ornaments.state[ornamentKey(ME_PROFILE, slot)]?.current;
      return v && { src: v.photoId ? ornaments.urls[v.photoId] : undefined, caption: v.caption };
    },
    save: (slot, edit) => void ornaments.change(ME_PROFILE, slot, edit, ME, now()),
    decode,
    crop,
  };
  /** Shared by Home's card and the group profile (RENAME-2). The note follows only a successful save (RENAME-4). */
  const renameGroup = async (groupId: string, raw: string) => {
    const check = validateGroupName(raw);
    if (!check.ok) return;
    if (live.has(groupId)) return live.rename(groupId, check.name);
    await saveGroupName(groupId, check.name);
    dispatch({ type: "rename", id: crypto.randomUUID(), conversationId: conversationId("group", groupId), by: ME, name: check.name, at: now() });
  };
  /** Everything a gift needs, for Me and Daily 5 (docs/specs/gifts.md). */
  const giftDeps: GiftDeps = { store: giftStore(data.storageSuffix), events: giftEvents(data.storageSuffix), photos: store, placements: circle.placements, groups: sendGroups, friends: viewerData.friends, senderName: myName, payment: paymentService, delivery: giftDelivery(data.storageSuffix),
    keepOwn: gifts.receive,
    birthdays,
    // A gift opening on someone's birthday, sent from anywhere, marks their reminder (MAILBOX-12).
    onSentGift: (g) => {
      if (g.to?.kind !== "person") return;
      const today = dayKey(now());
      const day = birthdayFor(birthdays[g.to.id], g.opens.kind === "on" ? g.opens.day : today, today);
      if (day) inboxDispatch({ type: "birthdayGift", personId: g.to.id, day });
    },
    onLanded: (id) => {
      setLanding(id);
      showShelf();
    },
  };
  /** The next time together on Home's trees (HOME-19). */
  const countdowns = Object.fromEntries(
    homeGroups.flatMap((g) => {
      const tag = countdownTag(activeGoal(goals, g.id, now()), now());
      return tag ? [[g.id, tag]] : [];
    }),
  );

  return (
    <>
      {screen()}
      {popups.screen}
      {starting && (
        <StartCircleClient
          mine={viewerData.groups}
          me={myName || undefined}
          now={now}
          invites={shared ? sharedInvites : inviteService}
          signInFirst={
            shared &&
            (() => {
              if (shared.account.status === "in") return false;
              shared.signIn();
              return true;
            })
          }
          share={shareService}
          onCreate={makeCircle}
          leaveLabel={starting === "tree" ? "Close" : undefined}
          onBackToLetter={() => {
            setStarting(false);
            if (starting === "letter") setLetterAgain((n) => n + 1);
          }}
          onDone={(id) => {
            // The tour follows your first circle, the one the letter started (ONB-14).
            const first = starting === "letter";
            setStarting(false);
            setFocus(id);
            navigate("Circles");
            if (first) setTourDue((d) => ({ n: (d?.n ?? 0) + 1 }));
          }}
        />
      )}
      {notice && <GiftToast plain text={notice} onDismiss={() => setNotice(undefined)} />}
      {spot && spotShown && shared && (
        <JoinClient
          token={spot}
          service={shared}
          onClose={() => {
            setSpot(null);
            inviteLink.clear();
          }}
          onJoined={(c) => {
            setSpot(null);
            inviteLink.clear();
            inboxDispatch({ type: "welcome", at: now() });
            void live.refresh().then(() => {
              setFocus(c.circleId);
              navigate("Circles");
              if (c.joined) setTourDue((d) => ({ n: (d?.n ?? 0) + 1, joined: c.name }));
            });
          }}
        />
      )}
      <TourClient state={tour} dispatch={(a) => setTour((s) => tourReducer(s, a))} onNavigate={navigate} />
      {nudgeSettings && (
        <NudgesSettingsClient
          deps={{ state: nudges.state, dispatch: nudges.dispatch, friends: viewerData.friends, placements: circle.placements }}
          onCheckInNow={() => {
            setNudgeSettings(false);
            setCheckInNow((n) => n + 1);
          }}
          onBack={() => setNudgeSettings(false)}
        />
      )}
      {asking && (
        <AboutClient
          start={about.about}
          onDone={(answers, on) => {
            about.save(answers);
            // "Turn on nudges" turns both on; "Not now" turns reach-out nudges off (ONB-27).
            nudges.dispatch({ type: "reachOut", on });
            if (on) nudges.dispatch({ type: "sunday", on: true });
            setAsking(false);
          }}
        />
      )}
      {plansOpen && <PlansClient state={plans.state} dispatch={plans.dispatch} people={planPeople} now={now} onBack={() => setPlansOpen(false)} />}
      {planShown && (
        <PlanHost
          plan={planShown}
          name={planName(planShown.who) ?? ""}
          onAct={(p) => (p.action === "memory" ? navigate("Daily 5") : openConversation(p.who))}
          onDone={() => setPlanShown(null)}
        />
      )}
      <NudgesHost
        onShowing={setNudgeShowing}
        checkInNow={checkInNow}
        onOpenSettings={() => setNudgeSettings(true)}
        deps={{
          ...nudges,
          now,
          friends: viewerData.friends,
          placements: circle.placements,
          chat,
          chatDispatch: dispatch,
          groups: homeGroups,
          photos: store,
          decode,
          share: shareService,
          // One thing at a time: only on Circles, once the intro is over and nothing else is up (NUDGE-8).
          free: quiet && !planShown && !planWaiting,
        }}
      />
    </>
  );

  function screen() {
  switch (tab) {
    case "Circles":
      return (
        <HomeClient
          key={focus}
          focus={focus}
          groups={homeGroups}
          friends={data.friends}
          chat={chat}
          circle={circle}
          circleDispatch={circleDispatch}
          gifts={gifts.list}
          giftActions={{
            receive: (g) => {
              gifts.receive(g);
              popups.show(g.id);
            },
            onShowShelf: showShelf,
          }}
          now={now}
          onOpenChat={openChat}
          nav={nav}
          ornaments={ornamentControls}
          onRename={renameGroup}
          countdowns={countdowns}
          mail={{ state: inboxState, dispatch: inboxDispatch, recipientName: myName || undefined, onStartCircle: () => setStarting("letter"), letterAgain }}
          onStartCircle={() => setStarting("tree")}
          giftMaker={giftDeps}
        />
      );
    case "Daily 5":
      return <Daily5Client store={store} track={trackStoreWork} now={now} hasFace={hasFace} decode={decode} folders={folders} history={sendsSaved} photoAsk={photoAsk} sheetText={shared && PHOTO_TEXT} plans={{ list: plans.state.plans, nameOf: planName }} recipients={recipients} dispatch={dispatch} nav={nav} gifts={giftDeps} drops={{ directory: data.directory, mail: mailService, share: shareService, friends: data.friends, placements: circle.placements }} />;
    case "Archive":
      return <ArchiveClient data={viewerData} now={now} store={archive} track={trackArchiveWork} readCapture={readCapture} decode={decode} nav={nav} onOpenChat={openChat} />;
    case "Messages":
      return (
        <MessagesClient
          chat={chat}
          dispatch={dispatch}
          now={now}
          store={live.photos}
          groups={homeGroups}
          friends={data.friends}
          members={live.people}
          photoTo={(id) =>
            liveChat(id)
              ? {
                  camera,
                  file: async (file) => {
                    const [image, taken] = await Promise.all([decode(file), readCapture(file)]);
                    await live.sendChatPhoto(id.slice("group:".length), { image, takenAt: taken ?? file.lastModified, fileDated: taken === undefined });
                  },
                  now: (image) => live.sendChatPhoto(id.slice("group:".length), { image, takenAt: now(), fileDated: false }),
                }
              : undefined
          }
          reactionsIn={(id) => {
            if (!liveChat(id)) return undefined;
            const groupId = id.slice("group:".length);
            return {
              all: live.reactions,
              classics: live.classics.filter((c) => c.groupId === groupId).map((c) => c.id),
              camera,
              faces: myFaces,
              prepare: async (file, max) => crop(await decode(file), undefined, max),
              react: (on, using) => live.react(groupId, on, using),
              takeBack: live.takeBack,
              addClassic: (image) => live.addClassic(groupId, image),
              removeClassic: live.removeClassic,
            };
          }}
          replies={data.replies}
          initialOpenId={openThread}
          nav={nav}
          logos={{
            lineOf: (groupId) => {
              const v = ornaments.state[ornamentKey(groupId, LOGO)]?.current;
              return v && changedLine(v, nameOf, now(), "the logo");
            },
            canUndo: (groupId) => canUndo(ornaments.state, groupId, LOGO),
            onSave: (groupId, image) => void ornaments.change(groupId, LOGO, image.then((image) => ({ image, caption: "" })), ME, now()),
            onUndo: (groupId) => void ornaments.undo(groupId, LOGO),
            decode,
            crop,
          }}
          profile={{
            goals,
            dispatchGoal,
            placements: circle.placements,
            upTo: data.upTo,
            ornaments: ornamentControls,
            colors: { overrides, onChange: setColorOverride },
            rename: renameGroup,
            setHeaderPhoto: saveHeaderPhoto,
            invite: inviteTo,
          }}
        />
      );
    case "Me":
      return <MeClient data={viewerData} now={now} store={archive} nav={nav} gifts={giftDeps} findMe={findMeSetting} mailboxSetting={mailboxFrom} received={gifts.list} startOnShelf={meOnShelf} landing={landing} profile={{ store: profileStore, photos: profilePhotos }} grewUp={about.about.places} onNudges={() => setNudgeSettings(true)} onPlans={() => setPlansOpen(true)} />;
  }
  }
}
