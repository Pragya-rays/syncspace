// Mirrors the server's responses by hand until shared types move to packages/shared.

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
  | "board:create"
  | "column:manage"
  | "task:create"
  | "task:update"
  | "task:delete"
  | "comment:create";

export type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  createdAt: string;
};

/** Includes my role in it. */
export type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  role: Role;
};

/** Also includes what I'm allowed to do in it. */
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

export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

/** A card on a board ("task" in the API and the database). */
export type Task = {
  id: string;
  title: string;
  description: string | null;
  priority: Priority;
  dueDate: string | null; // midnight UTC of the due day, e.g. "2026-12-31T00:00:00.000Z"
  position: number;
  columnId: string;
  assignee: { id: string; name: string; avatarUrl: string | null } | null;
};

export type Column = {
  id: string;
  name: string;
  position: number;
  tasks: Task[]; // already in board order
};

/** One board with everything on it: GET /api/workspaces/:id/boards/:boardId. */
export type BoardDetail = Board & {
  columns: Column[]; // already in board order
};

/** On a card, newest first. */
export type Comment = {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: { id: string; name: string; avatarUrl: string | null };
};

export type CommentPage = { comments: Comment[]; nextBefore: string | null };

/** The card it's about. Names are saved when it happens. */
export type NotificationPayload = {
  taskId: string;
  taskTitle: string;
  boardId: string;
  boardName: string;
  workspaceId: string;
  workspaceName: string;
  actorName: string;
};

export type AppNotification = {
  id: string;
  type: "task.assigned" | "task.commented";
  payload: NotificationPayload;
  readAt: string | null;
  createdAt: string;
};

export type NotificationPage = {
  notifications: AppNotification[];
  unreadCount: number;
  nextBefore: string | null;
};

type ActivityBase = { id: string; createdAt: string; boardId: string | null; actor: { id: string; name: string } };

/** One line of a workspace's history. Names are saved when it happens, so renames don't rewrite it. */
export type ActivityEntry = ActivityBase &
  (
    | { type: "task.created"; payload: { taskId: string; taskTitle: string; column: string } }
    | { type: "task.moved"; payload: { taskId: string; taskTitle: string; fromColumn: string; toColumn: string } }
    | { type: "task.assigned"; payload: { taskId: string; taskTitle: string; assigneeId: string; assigneeName: string } }
    | { type: "task.commented"; payload: { taskId: string; taskTitle: string } }
    | { type: "task.deleted"; payload: { taskTitle: string } }
    | { type: "board.created"; payload: { boardName: string } }
    | { type: "member.joined"; payload: { role: Role } }
  );

export type ActivityPage = { activity: ActivityEntry[]; nextBefore: string | null };
