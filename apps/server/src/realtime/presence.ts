// Who is looking at each board right now. Kept in Redis so every API server sees the
// viewers connected to the others.
//
// One sorted set per board. Each open tab is one entry, "<userId>:<socketId>", scored with
// the time it expires. Servers push their tabs' times forward every HEARTBEAT_MS. If a
// server crashes, its entries stop being refreshed and are dropped once they expire.
import { redis } from "../lib/redis.js";

export const HEARTBEAT_MS = 20_000;
const ENTRY_TTL_MS = 3 * HEARTBEAT_MS; // two missed heartbeats are fine, three are not

export type Tab = { boardId: string; userId: string; socketId: string };

const presenceKey = (boardId: string) => `presence:${boardId}`;
const entry = (tab: Tab) => `${tab.userId}:${tab.socketId}`;
const userOf = (entry: string) => entry.slice(0, entry.indexOf(":"));

export async function addTab(tab: Tab) {
  const key = presenceKey(tab.boardId);
  // The key expires too, so a board nobody looks at doesn't leave an empty set behind.
  await redis.multi().zadd(key, Date.now() + ENTRY_TTL_MS, entry(tab)).pexpire(key, ENTRY_TTL_MS).exec();
}

export async function removeTab(tab: Tab) {
  await redis.zrem(presenceKey(tab.boardId), entry(tab));
}

/** Removes every tab the user has open on the board. True if there were any. */
export async function removeUser(boardId: string, userId: string): Promise<boolean> {
  const key = presenceKey(boardId);
  const mine = (await redis.zrange(key, 0, -1)).filter((e) => userOf(e) === userId);
  if (mine.length > 0) await redis.zrem(key, ...mine);
  return mine.length > 0;
}

/** Heartbeat: keep this server's tabs alive. */
export async function refreshTabs(tabs: Tab[]) {
  if (tabs.length === 0) return;
  const expires = Date.now() + ENTRY_TTL_MS;
  const batch = redis.multi();
  for (const tab of tabs) {
    // XX: only refresh entries that still exist; a tab that left stays gone.
    batch.zadd(presenceKey(tab.boardId), "XX", expires, entry(tab));
    batch.pexpire(presenceKey(tab.boardId), ENTRY_TTL_MS);
  }
  await batch.exec();
}

/** The users viewing the board (each once, however many tabs), after dropping expired tabs. */
export async function viewersOf(boardId: string): Promise<{ userIds: string[]; dropped: number }> {
  const key = presenceKey(boardId);
  const results = await redis.multi().zremrangebyscore(key, "-inf", Date.now()).zrange(key, 0, -1).exec();
  const dropped = (results?.[0]?.[1] as number | undefined) ?? 0;
  const entries = (results?.[1]?.[1] as string[] | undefined) ?? [];
  return { userIds: [...new Set(entries.map(userOf))], dropped };
}
