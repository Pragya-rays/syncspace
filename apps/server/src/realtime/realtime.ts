// Live board updates. Changes still go through the REST API (validated, permission checked,
// saved); afterwards the route broadcasts the result to everyone viewing that board.
import type { Server as HttpServer } from "node:http";
import { parseCookie } from "cookie";
import type { Request } from "express";
import { Server } from "socket.io";
import { env } from "../config/env.js";
import { can } from "../lib/permissions.js";
import { prisma } from "../lib/prisma.js";
import { verifyAccessToken } from "../lib/tokens.js";
import { ACCESS_COOKIE } from "../modules/auth/auth.cookies.js";
import type { BoardEvents, ClientToServerEvents, ServerToClientEvents, SocketData } from "./events.js";

type RealtimeServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

let io: RealtimeServer | null = null;

const boardRoom = (boardId: string) => `board:${boardId}`;
// Every tab a user has open, so we can reach all of them at once.
const userRoom = (userId: string) => `user:${userId}`;

// Under /api so the web app's existing /api proxy carries it. No trailing slash, because
// Next.js redirects "/api/socket.io/" to "/api/socket.io" and that would break polling.
export const SOCKET_PATH = "/api/socket.io";

// The browser sends this header with REST calls so its own change isn't echoed back to it.
export const SOCKET_ID_HEADER = "x-socket-id";

async function canReadBoard(userId: string, boardId: string): Promise<boolean> {
  const board = await prisma.board.findUnique({ where: { id: boardId }, select: { workspaceId: true } });
  if (!board) return false;
  const membership = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId: board.workspaceId } },
    select: { role: true },
  });
  return membership !== null && can(membership.role, "board:read");
}

export function attachRealtime(httpServer: HttpServer): RealtimeServer {
  io = new Server(httpServer, {
    path: SOCKET_PATH,
    addTrailingSlash: false,
    cors: { origin: env.WEB_URL, credentials: true },
    serveClient: false,
  });

  // Handshake auth: the same access cookie the REST API uses. Checked once, when connecting.
  io.use((socket, next) => {
    const token = parseCookie(socket.handshake.headers.cookie ?? "")[ACCESS_COOKIE];
    try {
      if (!token) throw new Error("no token");
      socket.data.userId = verifyAccessToken(token);
      next();
    } catch {
      // The browser refreshes its session and reconnects on this.
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    void socket.join(userRoom(socket.data.userId));

    socket.on("board:join", async (boardId, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      try {
        // Same answer for "no such board" and "not a member", like the REST API's 404.
        if (typeof boardId !== "string" || !(await canReadBoard(socket.data.userId, boardId))) {
          reply({ ok: false, error: "Board not found" });
          return;
        }
        await socket.join(boardRoom(boardId));
        reply({ ok: true });
      } catch (err) {
        console.error("board:join failed", err);
        reply({ ok: false, error: "Could not join the board" });
      }
    });

    socket.on("board:leave", (boardId) => {
      if (typeof boardId === "string") void socket.leave(boardRoom(boardId));
    });
  });

  return io;
}

// Send to everyone viewing the board except the tab that made the change.
export function broadcastToBoard<E extends keyof BoardEvents>(req: Request, event: E, payload: BoardEvents[E]) {
  if (!io) return; // tests that don't start the socket server
  const sender = req.get(SOCKET_ID_HEADER);
  const room = io.to(boardRoom(payload.boardId));
  const target = sender ? room.except(sender) : room;
  // Socket.IO can't follow a generic event name through its overloads, hence the cast.
  (target.emit as (event: E, payload: BoardEvents[E]) => boolean)(event, payload);
}

// A removed member stops getting updates at once, not when they next reconnect.
export async function revokeWorkspaceAccess(workspaceId: string, userId: string) {
  if (!io) return;
  const boards = await prisma.board.findMany({ where: { workspaceId }, select: { id: true } });
  const sockets = io.in(userRoom(userId));
  sockets.socketsLeave(boards.map((b) => boardRoom(b.id)));
  sockets.emit("access:revoked", { workspaceId });
}

export async function closeRealtime() {
  await io?.close();
  io = null;
}
