import { execSync } from "node:child_process";

export default function setup() {
  execSync("npx prisma migrate deploy", {
    // Point at the test database, not the dev one.
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
    stdio: "pipe",
  });
}
