// The worker program: a second process next to the API (npm run dev:worker). It runs the
// jobs the API queues: sending emails, writing the activity feed, the nightly cleanup.
// Run one or several; BullMQ hands each job to exactly one of them.
import { env } from "./config/env.js"; // must load first
import { closeQueues } from "./jobs/queues.js";
import { closeWorkers, scheduleCleanup, startWorkers } from "./jobs/workers.js";
import { closeMailer } from "./lib/mailer.js";
import { prisma } from "./lib/prisma.js";
import { closeRedis, connectRedis, redis } from "./lib/redis.js";

try {
  await connectRedis(); // for the live notifications (realtime/emitter.ts)
} catch (err) {
  console.error(`❌ Can't reach Redis at ${env.REDIS_URL}. Is Docker running? (npm run db:up)`);
  console.error(err instanceof Error ? err.message : err);
  redis.disconnect();
  process.exit(1);
}

const workers = startWorkers();
await scheduleCleanup();
console.log(`Worker running (${workers.map((w) => w.name).join(", ")}).`);
console.log(
  env.SMTP_URL
    ? `Emails go to ${new URL(env.SMTP_URL).host}`
    : `No SMTP_URL: emails are ${env.NODE_ENV === "production" ? "skipped" : "printed here"}`,
);

async function shutdown(signal: string) {
  console.log(`${signal} received, finishing running jobs`);
  await closeWorkers(workers);
  await closeQueues();
  closeMailer();
  await closeRedis();
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
