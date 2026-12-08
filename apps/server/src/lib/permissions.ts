// RBAC (role-based access control): who may do what inside a workspace.
// This file is the ONE place that answers "can a VIEWER create a board?".
// Routes never compare roles themselves; they ask for a permission by name:
//   router.post("/", requirePermission("board:create"), handler)
import type { Role } from "../generated/prisma/client.js";

const EVERYONE: Role[] = ["OWNER", "ADMIN", "MEMBER", "VIEWER"];

// Permission → roles that have it. Reading down the list gives you the whole
// security policy of the app on one screen.
export const PERMISSIONS = {
  "workspace:read": EVERYONE,
  "workspace:update": ["OWNER", "ADMIN"],
  "workspace:delete": ["OWNER"],

  "member:read": EVERYONE,
  "member:invite": ["OWNER", "ADMIN"],
  "member:update-role": ["OWNER", "ADMIN"],
  "member:remove": ["OWNER", "ADMIN"],

  "board:read": EVERYONE,
  "board:create": ["OWNER", "ADMIN", "MEMBER"],
} satisfies Record<string, Role[]>;

// "workspace:read" | "workspace:update" | ... : a typo becomes a compile error.
export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  // Widen to Role[] so .includes() accepts any role (e.g. ["OWNER"] is typed as "OWNER"[]).
  const allowed: Role[] = PERMISSIONS[permission];
  return allowed.includes(role);
}

/**
 * Every permission this role has. Sent to the frontend with the workspace, so the
 * UI can hide buttons without keeping its own copy of the rules. (The server still
 * checks every request: hiding a button is UX, not security.)
 */
export function permissionsFor(role: Role): Permission[] {
  return (Object.keys(PERMISSIONS) as Permission[]).filter((p) => can(role, p));
}

// Roles also form a ladder. Used for rules a yes/no permission can't express,
// like "an admin can remove a member, but not another admin or the owner".
const RANK: Record<Role, number> = { OWNER: 4, ADMIN: 3, MEMBER: 2, VIEWER: 1 };

/** True if role `a` is strictly above role `b` (OWNER > ADMIN > MEMBER > VIEWER). */
export function outranks(a: Role, b: Role): boolean {
  return RANK[a] > RANK[b];
}
