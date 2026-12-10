// Live board updates. Changes still go through the REST API (validated, permission checked,
// saved); afterwards the route broadcasts the result to everyone viewing that board.
//
// With the Redis adapter, a broadcast reaches sockets connected to *any* API server, not just
// the one that handled the request. That's what lets us run several servers side by side.
import type { Server as HttpServer } from "node:http";
import { createAdapter } from "@socket.io/redis-adapter";
import { parseCookie } from "cookie";
import type { Request } from "express";
import { type Socket, Server } from "socket.io";
import { env } from "../config/env.js";
import { can } from "../lib/permissions.js";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";
import { getRole } from "../lib/role-cache.js";
import { verifyAccessToken } from "../lib/tokens.js";
import { ACCESS_COOKIE } from "../modules/auth/auth.cookies.js";
import type { BoardEvents, ClientToServerEvents, ServerToClientEvents, SocketData } from "./events.js";
import { HEARTBEAT_MS, type Tab, addTab, refreshTabs, removeTab, removeUser, viewersOf } from "./presence.js";

type RealtimeServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type RealtimeSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

// The server the REST routes broadcast through.
let io: RealtimeServer | null = null;
// Every server this process started, with how to shut it down. Normally just one; the tests
// start a second to act as another API server.
const running = new Map<RealtimeServer, () => Promise<void>>();

const BOARD_PREFIX = "board:";
const boardRoom = (boardId: string) => `${BOARD_PREFIX}${boardId}`;
// Every tab a user has open, so we can reach all of them at once.
const userRoom = (userId: string) => `user:${userId}`;

const boardsOf = (socket: RealtimeSocket) =>
  [...socket.rooms].filter((room) => room.startsWith(BOARD_PREFIX)).map((room) => room.slice(BOARD_PREFIX.length));

// Under /api so the web app's existing /api proxy carries it. No trailing slash, because
// Next.js redirects "/api/socket.io/" to "/api/socket.io" and that would break polling.
export const SOCKET_PATH = "/api/socket.io";

// The browser sends this header with REST calls so its own change isn't echoed back to it.
export const SOCKET_ID_HEADER = "x-socket-id";

async function canReadBoard(userId: string, boardId: string): Promise<boolean> {
  const board = await prisma.board.findUnique({ where: { id: boardId }, select: { workspaceId: true } });
  if (!board) return false;
  const role = await getRole(board.workspaceId, userId);
  return role !== null && can(role, "board:read");
}

// ─── Presence ───

async function sendPresence(server: RealtimeServer, boardId: string) {
  const { userIds } = await viewersOf(boardId);
  const viewers =
    userIds.length === 0
      ? []
      : await prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        });
  server.to(boardRoom(boardId)).emit("presence:update", { boardId, viewers });
}

// Presence is a nice extra. If Redis hiccups, log it; joining and live updates still work.
async function updatePresence(server: RealtimeServer, change: () => Promise<unknown>, boardId: string) {
  try {
    await change();
    await sendPresence(server, boardId);
  } catch (err) {
    console.error("presence update failed", err);
  }
}

async function heartbeat(server: RealtimeServer) {
  // Only this server's own sockets; the other servers refresh theirs.
  const tabs: Tab[] = [];
  for (const socket of server.of("/").sockets.values()) {
    for (const boardId of boardsOf(socket)) tabs.push({ boardId, userId: socket.data.userId, socketId: socket.id });
  }
  try {
    await refreshTabs(tabs);
    // Tabs left behind by a crashed server have expired by now: tell the viewers.
    for (const boardId of new Set(tabs.map((t) => t.boardId))) {
      if ((await viewersOf(boardId)).dropped > 0) await sendPresence(server, boardId);
    }
  } catch (err) {
    console.error("presence heartbeat failed", err);
  }
}

// ─── Server ───

/** A Socket.IO server on this HTTP server, joined to the others through Redis. */
export function createRealtimeServer(httpServer: HttpServer): RealtimeServer {
  // The adapter needs two connections of its own: one to publish, and one that only listens
  // (a Redis connection in subscribe mode can't run other commands). Unlike the shared
  // connection, these queue commands while connecting, because the adapter subscribes at once.
  const pub = redis.duplicate({ lazyConnect: false, enableOfflineQueue: true, maxRetriesPerRequest: null });
  const sub = pub.duplicate();
  for (const client of [pub, sub]) client.on("error", (err) => console.warn(`Redis (live updates): ${err.message}`));

  const server: RealtimeServer = new Server(httpServer, {
    path: SOCKET_PATH,
    addTrailingSlash: false,
    cors: { origin: env.WEB_URL, credentials: true },
    serveClient: false,
    // The key names the Redis channels. Per environment, so a test run never talks to the
    // dev servers on the same Redis (channels aren't split by database number like keys are).
    adapter: createAdapter(pub, sub, { key: `syncspace:${env.NODE_ENV}` }),
  });

  // Handshake auth: the same access cookie the REST API uses. Checked once, when connecting.
  server.use((socket, next) => {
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

  // Presence work still running, so closing can wait for it instead of cutting Redis off
  // halfway through (that would fail the command and log an error).
  const inFlight = new Set<Promise<unknown>>();
  const track = (work: Promise<unknown>) => {
    inFlight.add(work);
    void work.finally(() => inFlight.delete(work));
  };

  server.on("connection", (socket) => {
    const { userId } = socket.data;
    void socket.join(userRoom(userId));

    socket.on("board:join", async (boardId, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      try {
        // Same answer for "no such board" and "not a member", like the REST API's 404.
        if (typeof boardId !== "string" || !(await canReadBoard(userId, boardId))) {
          reply({ ok: false, error: "Board not found" });
          return;
        }
        await socket.join(boardRoom(boardId));
        reply({ ok: true });
      } catch (err) {
        console.error("board:join failed", err);
        reply({ ok: false, error: "Could not join the board" });
        return;
      }
      if (!socket.connected) return; // closed while we were checking
      const tab = { boardId, userId, socketId: socket.id };
      track(updatePresence(server, () => addTab(tab), boardId));
    });

    socket.on("board:leave", async (boardId) => {
      if (typeof boardId !== "string" || !socket.rooms.has(boardRoom(boardId))) return;
      await socket.leave(boardRoom(boardId));
      track(updatePresence(server, () => removeTab({ boardId, userId, socketId: socket.id }), boardId));
    });

    // "disconnecting", not "disconnect": the socket's rooms are still listed at this point.
    socket.on("disconnecting", () => {
      for (const boardId of boardsOf(socket)) {
        track(updatePresence(server, () => removeTab({ boardId, userId, socketId: socket.id }), boardId));
      }
    });
  });

  const timer = setInterval(() => track(heartbeat(server)), HEARTBEAT_MS);
  timer.unref(); // don't keep the process alive just for this

  running.set(server, async () => {
    clearInterval(timer);
    await server.close(); // disconnects every socket, which starts their presence updates
    await Promise.allSettled(inFlight);
    await Promise.allSettled([pub.quit(), sub.quit()]);
  });
  return server;
}

export function attachRealtime(httpServer: HttpServer): RealtimeServer {
  io = createRealtimeServer(httpServer);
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
  const server = io;
  const boards = await prisma.board.findMany({ where: { workspaceId }, select: { id: true } });
  const sockets = server.in(userRoom(userId));
  sockets.socketsLeave(boards.map((b) => boardRoom(b.id)));
  sockets.emit("access:revoked", { workspaceId });
  // And they vanish from the "who's here" list, whichever server their tabs are on.
  for (const { id } of boards) {
    if (await removeUser(id, userId)) await sendPresence(server, id);
  }
}

/** Closes every server this process started (and the HTTP servers under them). */
export async function closeRealtime() {
  for (const close of running.values()) await close();
  running.clear();
  io = null;
}
