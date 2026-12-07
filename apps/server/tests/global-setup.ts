// Runs ONCE before all test files: brings the test database's tables up to date
// by applying every migration in prisma/migrations (the database is created if
// it doesn't exist yet).
import { execSync } from "node:child_process";

export default function setup() {
  execSync("npx prisma migrate deploy", {
    // Same env as the tests, so Prisma migrates the TEST database, not the dev one.
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
    stdio: "pipe", // keep Prisma's output quiet unless something fails
  });
}
