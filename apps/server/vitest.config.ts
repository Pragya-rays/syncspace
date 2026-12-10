// Vitest settings for the API tests (npm test).
import "dotenv/config"; // read .env so TEST_DATABASE_URL is available here
import { defineConfig } from "vitest/config";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

// Tests wipe every table before each test. Pointing them at the dev database
// would erase your data, so refuse to run unless a separate test DB is set.
if (!testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL is not set (see apps/server/.env.example)");
}
if (testDatabaseUrl === process.env.DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL must be different from DATABASE_URL");
}

// Same for Redis: tests empty it before every test. A different database number on the
// same Redis is enough, e.g. redis://localhost:6379/1.
const testRedisUrl = process.env.TEST_REDIS_URL;
if (!testRedisUrl) {
  throw new Error("TEST_REDIS_URL is not set (see apps/server/.env.example)");
}
if (testRedisUrl === (process.env.REDIS_URL ?? "redis://localhost:6379")) {
  throw new Error("TEST_REDIS_URL must be different from REDIS_URL");
}

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Set BEFORE any test code runs. dotenv never overwrites a variable that
    // already exists, so when src/config/env.ts loads .env later, these win:
    // the app under test talks to the test database and test Redis.
    env: {
      NODE_ENV: "test",
      DATABASE_URL: testDatabaseUrl,
      REDIS_URL: testRedisUrl,
    },
    globalSetup: ["tests/global-setup.ts"], // once: create/migrate the test DB
    setupFiles: ["tests/setup.ts"], // in every test file: wipe tables before each test
    // All test files share ONE database. Running them in parallel would let
    // one file's cleanup delete another file's data mid-test.
    fileParallelism: false,
    // Defaults are 5 s per test and 10 s per hook. Docker Desktop on Windows
    // sometimes stalls on disk for several seconds, which isn't a failing test.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
