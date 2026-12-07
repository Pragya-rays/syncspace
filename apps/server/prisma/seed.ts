// Seed script: fills the database with demo data.
// Run with: npm run db:seed (from the repo root). Safe to run again: it wipes first.
import { hashPassword } from "../src/lib/password.js";
import { prisma } from "../src/lib/prisma.js"; // loads .env through src/config/env.ts

// Every demo account uses this password (see the README).
const DEMO_PASSWORD = "password123";

async function main() {
  // 1. Wipe, children before parents. (Cascades would handle most of this,
  //    but explicit order makes the dependency graph obvious.)
  await prisma.refreshToken.deleteMany();
  await prisma.invite.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.column.deleteMany();
  await prisma.board.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.workspace.deleteMany();
  await prisma.user.deleteMany();

  // 2. Users, with a real bcrypt hash so you can log in as them (Day 2).
  //    Hash once and reuse it: bcrypt is slow on purpose.
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const alice = await prisma.user.create({
    data: { email: "alice@syncspace.dev", name: "Alice", passwordHash },
  });
  const bob = await prisma.user.create({
    data: { email: "bob@syncspace.dev", name: "Bob", passwordHash },
  });
  // A read-only user, to see RBAC in action (Day 3).
  const carol = await prisma.user.create({
    data: { email: "carol@syncspace.dev", name: "Carol", passwordHash },
  });

  // 3. Workspace + memberships + board + columns in ONE nested write.
  const workspace = await prisma.workspace.create({
    data: {
      name: "Acme Team",
      slug: "acme-team",
      members: {
        create: [
          { userId: alice.id, role: "OWNER" },
          { userId: bob.id, role: "MEMBER" },
          { userId: carol.id, role: "VIEWER" },
        ],
      },
      boards: {
        create: {
          name: "Product Launch",
          columns: {
            create: [
              { name: "To Do", position: 1000 },
              { name: "In Progress", position: 2000 },
              { name: "Done", position: 3000 },
            ],
          },
        },
      },
    },
    include: { boards: { include: { columns: { orderBy: { position: "asc" } } } } },
  });

  const board = workspace.boards[0]!;
  const [todo, doing, done] = board.columns;

  // 4. Tasks spread across columns, some assigned to Bob.
  const tasks = [
    { title: "Design landing page", columnId: todo!.id, position: 1000, priority: "HIGH", assigneeId: bob.id },
    { title: "Write API docs", columnId: todo!.id, position: 2000, priority: "LOW" },
    { title: "Set up CI pipeline", columnId: doing!.id, position: 1000, priority: "MEDIUM", assigneeId: bob.id },
    { title: "Fix login redirect bug", columnId: doing!.id, position: 2000, priority: "URGENT", assigneeId: alice.id },
    { title: "Create database schema", columnId: done!.id, position: 1000, priority: "HIGH", assigneeId: alice.id },
  ] as const;

  for (const t of tasks) {
    await prisma.task.create({ data: { ...t, createdById: alice.id } });
  }

  // 5. A comment so the Comment table isn't empty in Prisma Studio.
  const designTask = await prisma.task.findFirstOrThrow({ where: { title: "Design landing page" } });
  await prisma.comment.create({
    data: { body: "Use the new brand colors please!", taskId: designTask.id, authorId: alice.id },
  });

  console.log(`Seeded: 3 users, workspace "${workspace.name}", board "${board.name}", ${tasks.length} tasks`);
  console.log(
    `Log in as alice@ (OWNER), bob@ (MEMBER) or carol@syncspace.dev (VIEWER) with password "${DEMO_PASSWORD}"`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
