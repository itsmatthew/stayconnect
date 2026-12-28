import { updateDisplayName } from "../profiles";
import { handle, json, parseBody, type Deps } from "./kit";
import { updateMeBody } from "./schemas";

/** PATCH /api/me (API-24). TODO(#49): GET, seeded from the sign-in account. */
export function updateMeHandler(req: Request, deps: Deps): Promise<Response> {
  return handle(req, deps, async ({ req, db, userId }) => {
    const { displayName } = await parseBody(req, updateMeBody);
    const p = await updateDisplayName(db, userId, displayName);
    return json({ id: p.id, displayName: p.displayName, avatarUrl: p.avatarUrl });
  });
}
