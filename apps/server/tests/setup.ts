import { afterAll, beforeEach } from "vitest";
import { prisma } from "../src/lib/prisma.js";

beforeEach(async () => {
  // Cascades clear the rest. Workspaces first: Task.createdBy doesn't cascade from User.
  // DELETE over TRUNCATE: ~1 ms vs ~110 ms on tables this small.
  await prisma.workspace.deleteMany();
  await prisma.user.deleteMany();
});

// Otherwise the run hangs until idle connections time out.
afterAll(async () => {
  await prisma.$disconnect();
});
