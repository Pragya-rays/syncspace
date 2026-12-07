// Day 2's manual curl checks, now automated.
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { signUp } from "./helpers.js";

describe("auth", () => {
  it("register logs the user in: /me works with the cookies it set", async () => {
    const alice = await signUp("Alice");

    const res = await alice.agent.get("/api/auth/me").expect(200);
    expect(res.body.user.email).toBe("alice@test.dev");
    expect(res.body.user).not.toHaveProperty("passwordHash");
  });

  it("rejects /me without a cookie", async () => {
    await request(app).get("/api/auth/me").expect(401);
  });

  it("rejects a second account with the same email (any capitalization)", async () => {
    await signUp("Alice");
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Alice 2", email: "  ALICE@test.dev ", password: "password123" })
      .expect(409);
    expect(res.body.error).toMatch(/already exists/);
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    await signUp("Alice");
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: "alice@test.dev", password: "wrong-password" })
      .expect(401);
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@test.dev", password: "wrong-password" })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it("returns field-level errors for invalid input", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "", email: "not-an-email", password: "short" })
      .expect(400);
    const fields = res.body.issues.map((i: { field: string }) => i.field);
    expect(fields).toEqual(expect.arrayContaining(["name", "email", "password"]));
  });

  it("detects a reused refresh token and signs out every session", async () => {
    const alice = await signUp("Alice");

    // Grab the refresh token the browser holds right now.
    const login = await alice.agent
      .post("/api/auth/login")
      .send({ email: "alice@test.dev", password: "password123" })
      .expect(200);
    const oldRefreshCookie = login
      .get("Set-Cookie")!
      .find((c) => c.startsWith("refresh_token="))!
      .split(";")[0]!; // "refresh_token=abc..."

    // Normal refresh: the agent's token is rotated (old one is now revoked).
    await alice.agent.post("/api/auth/refresh").expect(204);

    // An "attacker" replays the old token → reuse detected.
    await request(app).post("/api/auth/refresh").set("Cookie", oldRefreshCookie).expect(401);

    // ...and Alice's current session was revoked too, so she must log in again.
    await alice.agent.post("/api/auth/refresh").expect(401);
  });
});
