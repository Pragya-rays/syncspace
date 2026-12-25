// The one live connection to the API, shared by every component. A Zustand store holds it
// so any component can read its status, and so it outlives page changes.
import { type Socket, io } from "socket.io-client";
import { create } from "zustand";
import { refreshSession } from "./session";
import type { AppNotification, Column, Comment, Task } from "./types";

// Same shapes as apps/server/src/realtime/events.ts.
// `renumbered`: other cards or columns were respaced too, so reload the board.
export type BoardEvents = {
  "task:created": { boardId: string; task: Task };
  "task:updated": { boardId: string; task: Task };
  "task:moved": { boardId: string; task: Task; renumbered: boolean };
  "task:deleted": { boardId: string; taskId: string };
  "column:created": { boardId: string; column: Column };
  "column:updated": { boardId: string; column: Column };
  "column:moved": { boardId: string; column: Column; renumbered: boolean };
  "column:deleted": { boardId: string; columnId: string };
};

/** Sent to everyone viewing the board, like BoardEvents. */
export type CommentEvents = {
  "comment:created": { boardId: string; taskId: string; comment: Comment };
  "comment:updated": { boardId: string; taskId: string; comment: Comment };
  "comment:deleted": { boardId: string; taskId: string; commentId: string };
};

export type Viewer = { id: string; name: string };

type ServerToClientEvents = { [E in keyof BoardEvents]: (payload: BoardEvents[E]) => void } & {
  [E in keyof CommentEvents]: (payload: CommentEvents[E]) => void;
} & {
  "access:revoked": (payload: { workspaceId: string }) => void;
  // Everyone viewing the board right now, you included. Sent whenever someone arrives or leaves.
  "presence:update": (payload: { boardId: string; viewers: Viewer[] }) => void;
  // Sent only to you, on every connection you have open.
  "notification:new": (notification: AppNotification) => void;
};

type ClientToServerEvents = {
  "board:join": (boardId: string, ack: (result: { ok: boolean; error?: string }) => void) => void;
  "board:leave": (boardId: string) => void;
};

export type LiveSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const SOCKET_ID_HEADER = "x-socket-id";

type LiveState = { socket: LiveSocket | null; status: "offline" | "connecting" | "online" };

export const useLive = create<LiveState>(() => ({ socket: null, status: "offline" }));

/** The shared connection, opened on first use. Browser only. */
export function getLiveSocket(): LiveSocket {
  const existing = useLive.getState().socket;
  if (existing) return existing;

  // Same origin: the /api proxy in next.config.ts forwards it to the API, cookies included.
  const socket: LiveSocket = io({ path: "/api/socket.io", addTrailingSlash: false });
  let triedRefresh = false;

  socket.on("connect", () => {
    triedRefresh = false;
    useLive.setState({ status: "online" });
  });
  socket.on("disconnect", () => {
    // `active`: Socket.IO is already retrying (e.g. the network dropped).
    useLive.setState({ status: socket.active ? "connecting" : "offline" });
  });
  socket.on("connect_error", async (error) => {
    if (socket.active) return; // a network problem; Socket.IO keeps retrying by itself
    // The server refused the login cookie, usually because the 15 minute access token
    // expired. Refresh it once and try again; if that fails the user has to log in again.
    if (error.message === "unauthorized" && !triedRefresh) {
      triedRefresh = true;
      try {
        await refreshSession();
        socket.connect();
        return;
      } catch {
        // fall through
      }
    }
    useLive.setState({ status: "offline" });
  });

  useLive.setState({ socket, status: "connecting" });
  return socket;
}

/** Our connection's id, sent with API calls so the server doesn't echo our own changes. */
export function getSocketId(): string | undefined {
  return useLive.getState().socket?.id;
}

/** On logout: the next user must get a connection with their own login. */
export function disconnectLive() {
  useLive.getState().socket?.disconnect();
  useLive.setState({ socket: null, status: "offline" });
}
