// What a reach-out nudge asks you to do, and the words to start with (docs/specs/nudges.md, NUDGE-9, NUDGE-18, NUDGE-19).
// Plain TypeScript.

export type ReachTheme = "memory" | "catchUp" | "joke" | "encourage";

/** The order themes take turns in. */
const ORDER: readonly ReachTheme[] = ["memory", "catchUp", "joke", "encourage"];

/** The theme of the nudge after `count` have shown. */
export function themeAt(count: number): ReachTheme {
  return ORDER[((count % ORDER.length) + ORDER.length) % ORDER.length];
}

/** `photos`: the theme sends a photo as a memory; the rest send your words as a text. */
export const THEMES: Readonly<Record<ReachTheme, { action: string; kicker: string; line: string; photos: boolean }>> = {
  memory: { action: "Share an old memory", kicker: "Share an old memory", line: "Send one of them an old memory. They’ll like it more than you think.", photos: true },
  catchUp: { action: "Catch up", kicker: "Catch up", line: "Ask one of them to catch up. A small plan goes a long way.", photos: false },
  joke: { action: "Drop an inside joke", kicker: "Drop an inside joke", line: "Bring back an old inside joke. Only you two will get it.", photos: false },
  encourage: { action: "Send encouragement", kicker: "Send encouragement", line: "A few kind words can make someone’s day.", photos: false },
};

export const STARTERS: Readonly<Record<ReachTheme, readonly string[]>> = {
  memory: ["remember when…", "still think about this", "we need to do this again", "this popped up and I thought of you"],
  catchUp: ["want to grab food this week?", "call later?", "free this weekend?", "coffee soon?", "how have you really been?"],
  joke: ["remember when…", "still laughing about…", "you know what I just thought of?", "never forget…"],
  encourage: ["enjoy your coffee this morning!", "did you catch the game last night?!", "go listen to this song: ", "hope today goes easy on you", "proud of you"],
};

/** Your own words for a starter, by friend id, then by the usual starter. */
export type MyStarters = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** The theme's starters for this friend: your own words where you changed one for them (NUDGE-19). */
export function startersFor(theme: ReachTheme, friendId: string, mine: MyStarters): { base: string; text: string }[] {
  return STARTERS[theme].map((base) => ({ base, text: mine[friendId]?.[base] ?? base }));
}
