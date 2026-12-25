// Every message the server and browser send each other, typed in one place.
import type { Prisma } from "../generated/prisma/client.js";
import type { columnSelect, taskSelect } from "../modules/boards/boards.selects.js";
import type { commentSelect } from "../modules/comments/comments.service.js";

type Task = Prisma.TaskGetPayload<{ select: typeof taskSelect }>;
type Column = Prisma.ColumnGetPayload<{ select: typeof columnSelect }>;
type Comment = Prisma.CommentGetPayload<{ select: typeof commentSelect }>;

// `renumbered`: the server respaced the other cards (or columns) too, so reload the board.
export type BoardEvents = {
  "task:created": { boardId: string; task: Task };
  "task:updated": { boardId: string; task: Task };
  "task:moved": { boardId: string; task: Task; renumbered: boolean };
  "task:deleted": { boardId: string; taskId: string };
  "column:created": { boardId: string; column: Column };
  "column:updated": { boardId: string; column: Column };
  "column:moved": { boardId: string; column: Column; renumbered: boolean };
  "column:deleted": { boardId: string; columnId: string };
  "comment:created": { boardId: string; taskId: string; comment: Comment };
  "comment:updated": { boardId: string; taskId: string; comment: Comment };
  "comment:deleted": { boardId: string; taskId: string; commentId: string };
};

export type ServerToClientEvents = {
  [E in keyof BoardEvents]: (payload: BoardEvents[E]) => void;
} & {
  // You were removed from this workspace.
  "access:revoked": (payload: { workspaceId: string }) => void;
  // Everyone viewing the board right now, you included. Sent whenever someone arrives or leaves.
  "presence:update": (payload: { boardId: string; viewers: Viewer[] }) => void;
  // A new notification for you, e.g. someone assigned you a card.
  "notification:new": (notification: LiveNotification) => void;
};

export type Viewer = { id: string; name: string };

// Sent by the worker to the user's own tabs (see emitter.ts).
export type LiveNotification = {
  id: string;
  type: string;
  payload: unknown;
  readAt: string | null;
  createdAt: string;
};

export type JoinResult = { ok: true } | { ok: false; error: string };

export type ClientToServerEvents = {
  "board:join": (boardId: string, ack: (result: JoinResult) => void) => void;
  "board:leave": (boardId: string) => void;
};

export type SocketData = { userId: string };
