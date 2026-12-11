import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { outbox } from "../src/lib/mailer.js";
import { prisma } from "../src/lib/prisma.js";
import { signUp } from "./helpers.js";
import { useWorkers, waitForJobs } from "./jobs-helpers.js";

// The email goes through the queue, so a worker has to send it.
useWorkers();

beforeEach(() => {
  outbox.length = 0;
});

async function requestReset(email: string) {
  await request(app).post("/api/auth/forgot-password").send({ email }).expect(204);
  await waitForJobs();
}

// The token from the newest reset email.
function tokenFromOutbox(): string {
  const link = outbox.at(-1)?.text.match(/\/reset-password\/(\S+)/);
  if (!link) throw new Error("No reset email was sent");
  return link[1]!;
}

function login(email: string, password: string) {
  return request(app).post("/api/auth/login").send({ email, password });
}

describe("password reset", () => {
  it("answers the same for an unknown email and sends nothing", async () => {
    await requestReset("nobody@test.dev");
    expect(outbox).toHaveLength(0);
  });

  it("emails a link that sets a new password and signs out every session", async () => {
    const alice = await signUp("Alice");
    await requestReset("  ALICE@test.dev ");
    expect(outbox[0]!.to).toBe("alice@test.dev");

    await request(app)
      .post("/api/auth/reset-password")
      .send({ token: tokenFromOutbox(), password: "new-password-456" })
      .expect(204);

    await login("alice@test.dev", "password123").expect(401);
    await login("alice@test.dev", "new-password-456").expect(200);
    // The session from before the reset can't be refreshed any more.
    await alice.agent.post("/api/auth/refresh").expect(401);
  });

  it("works only once", async () => {
    await signUp("Alice");
    await requestReset("alice@test.dev");
    const token = tokenFromOutbox();

    await request(app).post("/api/auth/reset-password").send({ token, password: "first-new-pass" }).expect(204);
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({ token, password: "second-new-pass" })
      .expect(400);
    expect(res.body.error).toMatch(/expired or was already used/);
    await login("alice@test.dev", "first-new-pass").expect(200);
  });

  it("rejects an expired link", async () => {
    await signUp("Alice");
    await requestReset("alice@test.dev");
    await prisma.passwordReset.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

    await request(app)
      .post("/api/auth/reset-password")
      .send({ token: tokenFromOutbox(), password: "new-password-456" })
      .expect(400);
    await login("alice@test.dev", "password123").expect(200);
  });

  it("only the newest link works", async () => {
    await signUp("Alice");
    await requestReset("alice@test.dev");
    const oldToken = tokenFromOutbox();
    await requestReset("alice@test.dev");

    await request(app).post("/api/auth/reset-password").send({ token: oldToken, password: "new-password-456" }).expect(400);
    await request(app)
      .post("/api/auth/reset-password")
      .send({ token: tokenFromOutbox(), password: "new-password-456" })
      .expect(204);
  });

  it("checks the new password like sign up does", async () => {
    await signUp("Alice");
    await requestReset("alice@test.dev");
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: tokenFromOutbox(), password: "short" })
      .expect(400);
    expect(res.body.issues[0].field).toBe("password");
  });
});
