import { createGroup, listGroups, updateGroup } from "../groups";
import { handle, json, parseBody, type Deps } from "./kit";
import { createGroupBody, updateGroupBody } from "./schemas";

/** POST /api/groups (API-8) */
export function createGroupHandler(req: Request, deps: Deps): Promise<Response> {
  return handle(req, deps, async ({ req, db, userId }) => {
    const { name, ...look } = await parseBody(req, createGroupBody);
    return json(await createGroup(db, userId, name, look), 201);
  });
}

/** GET /api/groups (API-9). `you` marks the caller among the members, so the app never needs its own id. */
export function listGroupsHandler(req: Request, deps: Deps): Promise<Response> {
  return handle(req, deps, async ({ db, userId }) => {
    const groups = await listGroups(db, userId);
    return json({ groups: groups.map((g) => ({ ...g, members: g.members.map((m) => ({ ...m, you: m.id === userId })) })) });
  });
}

/** PATCH /api/groups/[id] (API-26) */
export function updateGroupHandler(req: Request, groupId: string, deps: Deps): Promise<Response> {
  return handle(req, deps, async ({ req, db, userId }) => {
    await updateGroup(db, userId, groupId, await parseBody(req, updateGroupBody));
    return json({ updated: true });
  });
}
