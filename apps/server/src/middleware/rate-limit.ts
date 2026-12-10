// Caps how often one IP (or one email) can hit a route, e.g. to slow down password guessing.
// The counters live in Redis, so every API server shares them.
import type { Request, RequestHandler } from "express";
import { HttpError } from "../lib/http-error.js";
import { redis, redisFailed } from "../lib/redis.js";

type RateLimitOptions = {
  /** Names the counter, e.g. "login:ip". */
  name: string;
  limit: number;
  windowSeconds: number;
  /** Who is being counted. Return undefined to skip this limit for the request. */
  key: (req: Request) => string | undefined;
};

export const byIp = (req: Request) => req.ip;

// Lower-cased so "Ann@x.com" and "ann@x.com" share a counter. Invalid bodies are skipped
// here; the route's own validation rejects them.
export const byEmail = (req: Request) => {
  const email: unknown = req.body?.email;
  return typeof email === "string" && email.trim() ? email.trim().toLowerCase() : undefined;
};

// Fixed window: the first request starts a counter that expires after windowSeconds.
export function rateLimit({ name, limit, windowSeconds, key }: RateLimitOptions): RequestHandler {
  return async (req, res, next) => {
    const who = key(req);
    if (!who) return next();
    const counter = `ratelimit:${name}:${who}`;

    let count: number;
    let msLeft: number;
    try {
      // MULTI runs the three as one step, so no other request can slip in between.
      // EXPIRE ... NX sets the timer only on the first hit; later hits don't extend it.
      const results = await redis.multi().incr(counter).expire(counter, windowSeconds, "NX").pttl(counter).exec();
      if (!results) throw new Error("transaction aborted");
      for (const [err] of results) if (err) throw err;
      count = results[0][1] as number;
      msLeft = results[2][1] as number;
    } catch (err) {
      // Redis is down. Letting people log in matters more than the limit.
      redisFailed(`rate limit ${name}`, err);
      return next();
    }

    if (count > limit) {
      const seconds = Math.max(1, Math.ceil(msLeft / 1000));
      res.setHeader("Retry-After", String(seconds));
      const wait = seconds < 60 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minutes`;
      throw new HttpError(429, `Too many attempts. Try again in ${wait}.`);
    }
    next();
  };
}
