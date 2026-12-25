// Single source of truth for role permissions; routes ask by permission name, never by role.
import type { Role } from "../generated/prisma/client.js";

const EVERYONE: Role[] = ["OWNER", "ADMIN", "MEMBER", "VIEWER"];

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

  // Columns affect everyone's board, so only admins change them.
  "column:manage": ["OWNER", "ADMIN"],
  "task:create": ["OWNER", "ADMIN", "MEMBER"],
  "task:update": ["OWNER", "ADMIN", "MEMBER"], // includes moving a card
  "task:delete": ["OWNER", "ADMIN", "MEMBER"],
  "comment:create": ["OWNER", "ADMIN", "MEMBER"],
} satisfies Record<string, Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  // Widen so .includes() accepts any Role.
  const allowed: Role[] = PERMISSIONS[permission];
  return allowed.includes(role);
}

// Sent to the frontend so it can hide buttons; the server still checks every request.
export function permissionsFor(role: Role): Permission[] {
  return (Object.keys(PERMISSIONS) as Permission[]).filter((p) => can(role, p));
}

// For rules a yes/no permission can't express, like "admins can't remove other admins".
const RANK: Record<Role, number> = { OWNER: 4, ADMIN: 3, MEMBER: 2, VIEWER: 1 };

export function outranks(a: Role, b: Role): boolean {
  return RANK[a] > RANK[b];
}
