// For tests that need queued jobs to actually run: real BullMQ workers on the test Redis.
import type { Worker } from "bullmq";
import { afterAll, afterEach, beforeAll } from "vitest";
import { getQueues } from "../src/jobs/queues.js";
import { closeWorkers, startWorkers } from "../src/jobs/workers.js";
import { redis } from "../src/lib/redis.js";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Call at the top of a test file: starts the workers, and waits for jobs after each test. */
export function useWorkers() {
  let workers: Worker[] = [];
  beforeAll(async () => {
    // Earlier test files (which run no workers) can leave jobs behind in the test Redis.
    await redis.flushdb();
    workers = startWorkers();
  });
  // Before the next test empties Redis and the database under a job that's still running.
  afterEach(() => waitForJobs());
  afterAll(() => closeWorkers(workers));
}

/** Waits until no job is waiting or running in any queue. */
export async function waitForJobs(timeoutMs = 10_000) {
  const queues = Object.values(getQueues());
  const deadline = Date.now() + timeoutMs;
  // Twice in a row: a job finishing can add another (activity → email) between two reads.
  let quietReads = 0;
  while (quietReads < 2) {
    if (Date.now() > deadline) throw new Error("jobs still running after the timeout");
    const counts = await Promise.all(queues.map((q) => q.getJobCounts("waiting", "active", "prioritized")));
    const busy = counts.some((c) => Object.values(c).some((n) => n > 0));
    quietReads = busy ? 0 : quietReads + 1;
    await sleep(busy ? 25 : 50);
  }
}
