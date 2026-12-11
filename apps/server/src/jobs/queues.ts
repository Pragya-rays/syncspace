// The job queues. The API only *adds* jobs here; the worker process (src/worker.ts) runs them.
// A queue is a list kept in Redis, so jobs survive a restart of either process.
import { type ConnectionOptions, type JobsOptions, Queue } from "bullmq";
import { env } from "../config/env.js";
import type { Mail } from "../lib/mailer.js";
import type { ActivityJob } from "./activity.js";

/** Redis connection settings for BullMQ, from REDIS_URL. Each queue and worker opens its own. */
export function bullConnection(): ConnectionOptions {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: Number(url.pathname.slice(1) || 0),
    tls: url.protocol === "rediss:" ? {} : undefined,
  };
}

export const QUEUE = { email: "email", activity: "activity", maintenance: "maintenance" } as const;

const emailJobOptions: JobsOptions = {
  // SMTP servers fail now and then; try 5 times, waiting 10 s, 20 s, 40 s, 80 s in between.
  attempts: 5,
  backoff: { type: "exponential", delay: 10_000 },
  // The job holds the email text, which can be a reset link. Delete it once it's sent; keep
  // failed ones for a day so you can see why they failed.
  removeOnComplete: true,
  removeOnFail: { age: 24 * 60 * 60 },
};

const activityJobOptions: JobsOptions = {
  attempts: 3,
  backoff: { type: "exponential", delay: 2_000 },
  removeOnComplete: { count: 1000 },
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};

// Made on first use, so importing this file doesn't open Redis connections.
let queues: { email: Queue<Mail>; activity: Queue<ActivityJob>; maintenance: Queue } | null = null;

export function getQueues() {
  if (!queues) {
    const connection = bullConnection();
    queues = {
      email: new Queue<Mail>(QUEUE.email, { connection, defaultJobOptions: emailJobOptions }),
      activity: new Queue<ActivityJob>(QUEUE.activity, { connection, defaultJobOptions: activityJobOptions }),
      maintenance: new Queue(QUEUE.maintenance, { connection }),
    };
    for (const queue of Object.values(queues)) {
      queue.on("error", (err) => console.warn(`Queue ${queue.name}: ${err.message}`));
    }
  }
  return queues;
}

/** Hand an email to the worker. Resolves once the job is safely in Redis, not when it's sent. */
export async function queueMail(mail: Mail): Promise<void> {
  await getQueues().email.add("send", mail);
}

/**
 * Record something that happened, for the activity feed and notifications. Never fails the
 * request that called it: the change itself already worked, the feed is extra.
 */
export function recordActivity(job: ActivityJob): void {
  getQueues()
    .activity.add(job.type, job)
    .catch((err) => console.error(`Couldn't queue activity ${job.type}:`, err instanceof Error ? err.message : err));
}

export async function closeQueues() {
  if (!queues) return;
  const all = Object.values(queues);
  queues = null;
  await Promise.all(all.map((q) => q.close()));
}
