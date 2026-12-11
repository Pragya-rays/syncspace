// End-to-end tests: a real browser clicking through the real app.
//
// Playwright starts its own copy of everything on separate ports, with its own database and
// Redis number, so it never touches your dev data and your dev servers can keep running:
//   web 3100 → API 4100 → Postgres "syncspace_e2e", Redis db 2, Mailpit (shared, read by address)
import { defineConfig, devices } from "@playwright/test";
import { API_URL, E2E_REDIS_URL, WEB_URL } from "./env";

const CI = !!process.env.CI;

// For the API and the worker. Spread over process.env so PATH etc. still reach them; dotenv
// in the server never overrides a variable that's already set, so these win over apps/server/.env.
const serverEnv = {
  ...process.env,
  NODE_ENV: "development",
  PORT: "4100",
  DATABASE_URL: process.env.E2E_DATABASE_URL ?? "postgresql://syncspace:syncspace@localhost:5433/syncspace_e2e",
  REDIS_URL: E2E_REDIS_URL,
  JWT_ACCESS_SECRET: "e2e-only-secret-that-signs-nothing-real-0123456789",
  WEB_URL,
  SMTP_URL: process.env.E2E_SMTP_URL ?? "smtp://localhost:1025",
} as Record<string, string>;

export default defineConfig({
  testDir: "./tests",
  // Each test makes its own users, so tests can run side by side.
  fullyParallel: true,
  workers: CI ? 2 : 3,
  // A retry in CI absorbs the odd slow machine; locally a failure should show at once.
  retries: CI ? 1 : 0,
  // A test.only left in by mistake fails the CI run instead of silently skipping the rest.
  forbidOnly: CI,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: CI ? [["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: WEB_URL,
    // On failure: a screenshot, and a trace you can step through with `npx playwright show-trace`.
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],

  webServer: [
    {
      name: "api",
      cwd: "../server",
      // Migrations first, so the e2e database always has every table.
      command: "npx prisma migrate deploy && npx tsx src/index.ts",
      url: `${API_URL}/health`,
      env: serverEnv,
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
    {
      name: "worker",
      cwd: "../server",
      command: "npx tsx src/worker.ts",
      wait: { stdout: /Worker running/ },
      env: serverEnv,
      timeout: 120_000,
    },
    {
      name: "web",
      cwd: "../web",
      // A production build: closest to what users get. API_URL is read at build time.
      command: "npx next build && npx next start --port 3100",
      url: WEB_URL,
      env: { ...process.env, API_URL, NEXT_DIST_DIR: ".next-e2e" } as Record<string, string>,
      reuseExistingServer: !CI,
      timeout: 300_000,
    },
  ],
});
