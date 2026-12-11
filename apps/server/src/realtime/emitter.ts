// Lets a process with no Socket.IO server (the worker) send to browsers. It publishes the
// message on Redis, the same channel the API servers' Redis adapter listens on, and whichever
// server holds the user's tabs delivers it.
import { Emitter } from "@socket.io/redis-emitter";
import { redis } from "../lib/redis.js";
import type { LiveNotification, ServerToClientEvents } from "./events.js";
import { ADAPTER_KEY, userRoom } from "./rooms.js";

let emitter: Emitter<ServerToClientEvents> | null = null;

export function sendToUser(userId: string, notification: LiveNotification) {
  emitter ??= new Emitter<ServerToClientEvents>(redis, { key: ADAPTER_KEY });
  emitter.to(userRoom(userId)).emit("notification:new", notification);
}
