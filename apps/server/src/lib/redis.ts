// One shared Redis connection for everyday commands: role cache, rate limits, presence.
import { Redis } from "ioredis";
import { env } from "../config/env.js";

export const redis = new Redis(env.REDIS_URL, {
  // Don't connect on import. index.ts (and the tests) call connectRedis() and wait, so a
  // missing Redis is a clear startup error instead of a hang on the first request.
  lazyConnect: true,
  // If Redis goes down later, fail commands at once instead of queueing them until it's
  // back. The callers then fall back: the role cache asks Postgres, rate limits let the
  // request through.
  enableOfflineQueue: false,
  maxRetriesPerRequest: 1,
});

// Without a listener, ioredis prints "Unhandled error event" while it retries.
redis.on("error", (err) => console.warn(`Redis: ${err.message}`));

export async function connectRedis() {
  // "wait": never connected (lazyConnect). "end": closed on purpose, e.g. by a test.
  if (redis.status === "wait" || redis.status === "end") await redis.connect();
}

export async function closeRedis() {
  if (redis.status !== "end") await redis.quit();
}

// For features that keep working without Redis: log and carry on.
export function redisFailed(what: string, err: unknown) {
  console.warn(`Redis ${what} failed, carrying on without it:`, err instanceof Error ? err.message : err);
}
