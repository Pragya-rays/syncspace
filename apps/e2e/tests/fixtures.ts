// Shared helpers for the e2e tests. Tests import `test` and `expect` from here, not from
// @playwright/test, so they get the setup below.
import { type APIRequestContext, test as base, expect } from "@playwright/test";
import { Redis } from "ioredis";
import { E2E_REDIS_URL, MAILPIT_URL } from "../env";

export { expect };

export const PASSWORD = "password123";

/** An address no other test (or earlier run) has used. */
export function uniqueEmail(name: string) {
  return `${name.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@e2e.test`;
}

export type User = { name: string; email: string };

export const test = base.extend<{ resetRateLimits: void }, { redis: Redis }>({
  // One Redis connection per Playwright worker process, closed when it finishes.
  redis: [
    async ({}, use) => {
      const redis = new Redis(E2E_REDIS_URL);
      await use(redis);
      await redis.quit();
    },
    { scope: "worker" },
  ],
  // Runs before every test (auto). The tests sign up a lot of people from one IP, which the
  // sign-up limit (10 an hour) would soon block. Only the e2e Redis is touched.
  resetRateLimits: [
    async ({ redis }, use) => {
      const keys = await redis.keys("ratelimit:*");
      if (keys.length > 0) await redis.del(...keys);
      await use();
    },
    { auto: true },
  ],
});

// ─── Setup through the API ───
// For the steps a test isn't about. `request` is a page's or context's request object, so
// the login cookies it gets are the browser's too.

export async function signUp(request: APIRequestContext, name: string): Promise<User> {
  const email = uniqueEmail(name);
  const res = await request.post("/api/auth/register", { data: { name, email, password: PASSWORD } });
  expect(res.status(), await res.text()).toBe(201);
  return { name, email };
}

export async function createWorkspace(request: APIRequestContext, name: string): Promise<string> {
  const res = await request.post("/api/workspaces", { data: { name } });
  expect(res.status()).toBe(201);
  return (await res.json()).workspace.id;
}

export async function createBoard(request: APIRequestContext, workspaceId: string, name: string): Promise<string> {
  const res = await request.post(`/api/workspaces/${workspaceId}/boards`, { data: { name } });
  expect(res.status()).toBe(201);
  return (await res.json()).board.id;
}

/** Owner invites the member's email, the member accepts. */
export async function addMember(
  owner: APIRequestContext,
  member: APIRequestContext,
  workspaceId: string,
  email: string,
  role: "ADMIN" | "MEMBER" | "VIEWER",
) {
  const res = await owner.post(`/api/workspaces/${workspaceId}/invites`, { data: { email, role } });
  expect(res.status()).toBe(201);
  const token = new URL((await res.json()).inviteUrl).pathname.split("/").pop();
  expect((await member.post(`/api/invites/${token}/accept`)).status()).toBe(200);
}

// ─── Mailpit ───

/** The newest email to `to`. Waits up to 30 s: enough for the worker to retry one failed send. */
export async function latestEmail(to: string): Promise<{ subject: string; text: string }> {
  let found: { ID: string; Subject: string } | undefined;
  await expect
    .poll(
      async () => {
        const res = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
        found = (await res.json()).messages?.[0];
        return found;
      },
      { timeout: 30_000, message: `no email to ${to}` },
    )
    .toBeTruthy();
  const message = await (await fetch(`${MAILPIT_URL}/api/v1/message/${found!.ID}`)).json();
  return { subject: message.Subject, text: message.Text };
}
