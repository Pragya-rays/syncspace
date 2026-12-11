// Where the e2e copy of the app runs. Shared by playwright.config.ts and the tests.
export const WEB_URL = "http://localhost:3100";
export const API_URL = "http://localhost:4100";
export const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? "http://localhost:8025";
export const E2E_REDIS_URL = process.env.E2E_REDIS_URL ?? "redis://localhost:6379/2";
