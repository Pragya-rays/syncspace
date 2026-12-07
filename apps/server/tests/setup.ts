// Runs inside every test file, before its tests.
import { afterAll, beforeEach } from "vitest";
import { prisma } from "../src/lib/prisma.js";

// Every test starts with an EMPTY database, so tests can't affect each other
// and can run in any order.
beforeEach(async () => {
  // Deleting the two "root" tables empties everything else through
  // onDelete: Cascade (memberships, invites, boards, tasks, refresh tokens...).
  // Workspaces FIRST: deleting a user who created tasks is blocked (Task.createdBy
  // has no cascade), but deleting the workspace removes those tasks first.
  // (We tried TRUNCATE first: ~110 ms per call vs ~1 ms for DELETE on tiny tables.)
  await prisma.workspace.deleteMany();
  await prisma.user.deleteMany();
});

// Close the connection pool, or the test run waits for idle connections to time out.
afterAll(async () => {
  await prisma.$disconnect();
});
