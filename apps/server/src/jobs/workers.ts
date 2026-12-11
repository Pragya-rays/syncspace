// The workers: one per queue, each taking jobs off its queue and running them.
// Started by src/worker.ts (and by the tests that need jobs to run).
import { type Job, Worker } from "bullmq";
import { type Mail, deliverMail } from "../lib/mailer.js";
import { type ActivityJob, processActivity } from "./activity.js";
import { runCleanup } from "./cleanup.js";
import { QUEUE, bullConnection, getQueues } from "./queues.js";

export const CLEANUP_SCHEDULE = "0 3 * * *"; // every day at 03:00 (cron syntax)

export function startWorkers(): Worker[] {
  const connection = bullConnection();
  const workers = [
    // Up to 5 emails at once: sending is mostly waiting on the mail server.
    new Worker<Mail>(QUEUE.email, (job) => deliverMail(job.data), { connection, concurrency: 5 }),
    new Worker<ActivityJob>(QUEUE.activity, processActivity, { connection, concurrency: 5 }),
    new Worker(
      QUEUE.maintenance,
      async () => {
        const deleted = await runCleanup();
        console.log("🧹 Cleanup:", deleted);
        return deleted; // kept with the finished job, handy when checking it ran
      },
      { connection },
    ),
  ];

  for (const worker of workers) {
    worker.on("failed", (job: Job | undefined, err) => {
      const tries = job ? `try ${job.attemptsMade} of ${job.opts.attempts ?? 1}` : "";
      console.error(`❌ ${worker.name} job ${job?.name ?? ""} failed (${tries}): ${err.message}`);
    });
    worker.on("error", (err) => console.warn(`Worker ${worker.name}: ${err.message}`));
  }
  return workers;
}

/**
 * Registers the nightly cleanup. "Upsert": running this on every start, or from two workers,
 * still leaves exactly one schedule in Redis, and changing the time just updates it.
 */
export async function scheduleCleanup() {
  await getQueues().maintenance.upsertJobScheduler(
    "nightly-cleanup",
    { pattern: CLEANUP_SCHEDULE },
    { name: "cleanup", opts: { removeOnComplete: { count: 30 }, removeOnFail: { count: 30 } } },
  );
}

export async function closeWorkers(workers: Worker[]) {
  // Lets running jobs finish first (a job cut off halfway would run again on the next start).
  await Promise.all(workers.map((w) => w.close()));
}
