import { isUuid, type Db } from "./db";
import { NotFoundError } from "./errors";
import { resolveName } from "./profiles";

export type GroupRole = "owner" | "member";

export async function ensureUser(db: Db, userId: string): Promise<void> {
  await db.query("insert into users (id) values ($1) on conflict do nothing", [userId]);
}

export const LOGO_STYLES = ["crest", "badge", "varsity"] as const;
export type LogoStyle = (typeof LOGO_STYLES)[number];
/** How a circle looks to everyone in it (BE-17). */
export interface GroupLook {
  colorId?: string;
  logo?: LogoStyle;
}

/** One statement, so a group never exists without its owner (BE-1). */
export async function createGroup(db: Db, userId: string, name: string, look: GroupLook = {}): Promise<{ id: string; name: string }> {
  await ensureUser(db, userId);
  const rows = await db.query<{ id: string; name: string }>(
    `with g as (
       insert into groups (name, created_by, color_id, logo_style) values (trim($2), $1, $3, $4) returning id, name
     ), m as (
       insert into group_members (group_id, user_id, role) select id, $1, 'owner' from g
     )
     select id, name from g`,
    [userId, name, look.colorId ?? null, look.logo ?? null],
  );
  return rows[0];
}

/** BE-18. Any member: a circle's name and look belong to everyone in it, as in the app (RENAME-1). Fields left out stay as they are. */
export async function updateGroup(db: Db, userId: string, groupId: string, change: GroupLook & { name?: string }): Promise<void> {
  await requireMember(db, userId, groupId);
  await db.query(
    `update groups set name = coalesce(trim($2), name), color_id = coalesce($3, color_id), logo_style = coalesce($4, logo_style)
     where id = $1::uuid`,
    [groupId, change.name ?? null, change.colorId ?? null, change.logo ?? null],
  );
}

/** The check every group-scoped operation starts with (BE-2). Returns the caller's role. */
export async function requireMember(db: Db, userId: string, groupId: string): Promise<GroupRole> {
  if (!isUuid(groupId)) throw new NotFoundError();
  const rows = await db.query<{ role: GroupRole }>(
    "select role from group_members where group_id = $1::uuid and user_id = $2",
    [groupId, userId],
  );
  if (rows.length === 0) throw new NotFoundError();
  return rows[0].role;
}

export interface GroupSummary {
  id: string;
  name: string;
  role: GroupRole;
  colorId: string | null;
  logo: LogoStyle | null;
  createdAt: Date;
  joinedAt: Date;
  /** Everyone in it, the caller included, in the order they joined. */
  members: { id: string; displayName: string }[];
}

/** The groups the user is in now, newest group first (BE-16). Only their own memberships are read. */
export async function listGroups(db: Db, userId: string): Promise<GroupSummary[]> {
  const rows = await db.query<{
    id: string;
    name: string;
    role: GroupRole;
    color_id: string | null;
    logo_style: LogoStyle | null;
    created_at: Date | string;
    joined_at: Date | string;
    members: { id: string; name: string | null }[];
  }>(
    `select g.id, g.name, gm.role, g.color_id, g.logo_style, g.created_at, gm.joined_at,
            (select json_agg(json_build_object('id', o.user_id, 'name', u.display_name) order by o.joined_at, o.user_id)
             from group_members o join users u on u.id = o.user_id
             where o.group_id = g.id) as members
     from group_members gm
     join groups g on g.id = gm.group_id
     where gm.user_id = $1
     order by g.created_at desc, g.id`,
    [userId],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    role: r.role,
    colorId: r.color_id,
    logo: r.logo_style,
    createdAt: new Date(r.created_at),
    joinedAt: new Date(r.joined_at),
    members: r.members.map((m) => ({ id: m.id, displayName: resolveName({ displayName: m.name }) })),
  }));
}

// TODO(re-evaluate when per-group settings exist): let the owner allow members to manage invites, then check that setting here.
/** Owner-only actions (INV-1). A member who isn't the owner looks the same as a non-member: no way to probe roles. */
export async function requireOwner(db: Db, userId: string, groupId: string): Promise<void> {
  if ((await requireMember(db, userId, groupId)) !== "owner") throw new NotFoundError();
}
