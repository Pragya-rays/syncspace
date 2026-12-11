import { afterAll, beforeAll, beforeEach } from "vitest";
import { closeQueues } from "../src/jobs/queues.js";
import { prisma } from "../src/lib/prisma.js";
import { closeRedis, connectRedis, redis } from "../src/lib/redis.js";

beforeAll(async () => {
  await connectRedis();
});

beforeEach(async () => {
  // Cascades clear the rest. Workspaces first: Task.createdBy doesn't cascade from User.
  // DELETE over TRUNCATE: ~1 ms vs ~110 ms on tables this small.
  await prisma.workspace.deleteMany();
  await prisma.user.deleteMany();
  // Rate-limit counters, cached roles, presence and queued jobs from the last test. Only the
  // test database number (see vitest.config.ts).
  await redis.flushdb();
});

// Otherwise the run hangs until idle connections time out.
afterAll(async () => {
  await closeQueues();
  await prisma.$disconnect();
  await closeRedis();
});
