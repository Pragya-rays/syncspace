// UI only: the server enforces the real rules on every request.
import type { AssignableRole, Permission, Role, WorkspaceDetail } from "./types";

const RANK: Record<Role, number> = { OWNER: 4, ADMIN: 3, MEMBER: 2, VIEWER: 1 };

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MEMBER: "Member",
  VIEWER: "Viewer",
};

export const ROLE_DESCRIPTION: Record<AssignableRole, string> = {
  ADMIN: "Can invite people and manage members",
  MEMBER: "Can create and edit boards",
  VIEWER: "Can view everything, change nothing",
};

/** Same "ladder" rule as the server: strictly above. */
export function outranks(a: Role, b: Role): boolean {
  return RANK[a] > RANK[b];
}

/** The roles I may give someone: the ones below mine (never OWNER). */
export function assignableRoles(myRole: Role): AssignableRole[] {
  const all: AssignableRole[] = ["ADMIN", "MEMBER", "VIEWER"];
  return all.filter((role) => outranks(myRole, role));
}

/** The permission list comes from the server (GET /api/workspaces/:id). */
export function can(workspace: WorkspaceDetail | undefined, permission: Permission): boolean {
  return workspace?.permissions.includes(permission) ?? false;
}
