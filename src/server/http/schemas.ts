import { z } from "zod";
import { LOGO_STYLES } from "../groups";
import { MAX_EXPIRES_IN_DAYS, MAX_USES_PER_INVITE } from "../invites";
import { MAX_MESSAGE_CHARACTERS } from "../messages";

/** BE-15: 1 to 80 characters after trimming. Extra fields are dropped. */
const groupName = z.string().trim().min(1).max(80);
/** BE-17: a color's id and a logo style, both optional. */
const look = { colorId: z.string().regex(/^[a-z]{1,20}$/).optional(), logo: z.enum(LOGO_STYLES).optional() };
export const createGroupBody = z.object({ name: groupName, ...look });

/** BE-18. At least one field. */
export const updateGroupBody = z.object({ name: groupName.optional(), ...look }).refine((b) => Object.values(b).some((v) => v !== undefined));

/** PRF-3: 1 to 50 characters after trimming, counted like the database check. */
export const updateMeBody = z.object({ displayName: z.string().trim().min(1).refine((s) => [...s].length <= 50) });

/** CHAT-2, CHAT-3. The id is made on the sender's device. */
export const sendMessageBody = z.object({
  id: z.guid(),
  text: z.string().trim().min(1).refine((s) => [...s].length <= MAX_MESSAGE_CHARACTERS),
});

const yesNo = z.enum(["yes", "no"]).transform((v) => v === "yes");
/** PHOTO-3. Form fields, so everything arrives as text. */
export const sendPhotoFields = z.object({
  id: z.guid(),
  caption: z.string().trim().refine((s) => [...s].length <= 500),
  takenAt: z.iso.datetime().transform((s) => new Date(s)),
  fileDated: yesNo,
  sealed: yesNo,
});

/** RX-1, RX-2: on a message or a photo, with a classic or (then `photo` is in the form) your own picture. */
export const reactionFields = z.object({
  on: z.enum(["message", "photo"]),
  targetId: z.guid(),
  classicId: z.guid().optional(),
  caught: yesNo.optional(),
});

/** BE-15. Length is counted in characters, like the database check, so an emoji counts as one (not two UTF-16 units). */
export const sendMemoryBody = z.object({
  groupId: z.guid(),
  caption: z.string().refine((s) => [...s].length <= 500),
});

/** INV-3. Both fields optional (defaults are applied by the data layer); extra fields are dropped. */
export const createInviteBody = z.object({
  expiresInDays: z.number().int().min(1).max(MAX_EXPIRES_IN_DAYS).optional(),
  maxUses: z.number().int().min(1).max(MAX_USES_PER_INVITE).optional(),
});
