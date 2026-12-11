// Names shared by the Socket.IO servers (realtime.ts) and the worker's emitter (emitter.ts).
import { env } from "../config/env.js";

// Names the Redis channels the servers talk over. Per environment, so a test run never
// talks to the dev servers on the same Redis (channels aren't split by database number).
export const ADAPTER_KEY = `syncspace:${env.NODE_ENV}`;

export const BOARD_PREFIX = "board:";
export const boardRoom = (boardId: string) => `${BOARD_PREFIX}${boardId}`;
// Every tab a user has open, so we can reach all of them at once.
export const userRoom = (userId: string) => `user:${userId}`;
