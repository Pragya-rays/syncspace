// The shapes the API returns. They mirror the server's responses by hand for now;
// Day 6 moves shared types into packages/shared so both sides use one definition.

export type Role = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
export type AssignableRole = Exclude<Role, "OWNER">;

export type Permission =
  | "workspace:read"
  | "workspace:update"
  | "workspace:delete"
  | "member:read"
  | "member:invite"
  | "member:update-role"
  | "member:remove"
  | "board:read"
  | "board:create";

export type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  createdAt: string; // JSON has no Date type: dates arrive as ISO strings
};

/** A workspace as listed in the sidebar: includes MY role in it. */
export type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  role: Role;
};

/** One workspace in detail: also includes what I'm allowed to do in it. */
export type WorkspaceDetail = WorkspaceSummary & {
  permissions: Permission[];
};

export type Member = {
  role: Role;
  joinedAt: string;
  user: User;
};

export type Invite = {
  id: string;
  email: string;
  role: Role;
  expiresAt: string;
  createdAt: string;
  invitedBy: { id: string; name: string };
};

export type InvitePreview = {
  email: string;
  role: Role;
  expiresAt: string;
  status: "pending" | "accepted" | "expired";
  workspace: { name: string };
  invitedBy: { name: string };
};

export type Board = {
  id: string;
  name: string;
  createdAt: string;
};
