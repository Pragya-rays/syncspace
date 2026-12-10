import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { connectRedis, redis } from "../src/lib/redis.js";
import { signUp } from "./helpers.js";

// Supertest connects from 127.0.0.1, which TRUST_PROXY ("loopback") trusts, so each test
// can pretend to come from a different address with X-Forwarded-For.
const from = (ip: string) => ({ "X-Forwarded-For": ip });

function login(email: string, ip = "203.0.113.1", password = "wrong-password") {
  return request(app).post("/api/auth/login").set(from(ip)).send({ email, password });
}

describe("rate limits on the login routes", () => {
  it("allows 10 login attempts per email in 15 minutes, then answers 429", async () => {
    const { user } = await signUp("Ann");
    for (let i = 0; i < 10; i++) await login(user.email).expect(401);

    const blocked = await login(user.email, "203.0.113.1", "password123").expect(429);
    expect(blocked.body.error).toMatch(/Too many attempts\. Try again in \d+ minutes\./);
    const retryAfter = Number(blocked.headers["retry-after"]);
    expect(retryAfter).toBeGreaterThan(14 * 60);
    expect(retryAfter).toBeLessThanOrEqual(15 * 60);
  });

  it("counts the email however it's capitalised, from any IP", async () => {
    const { user } = await signUp("Ann");
    for (let i = 0; i < 10; i++) await login(i % 2 ? user.email.toUpperCase() : user.email, `198.51.100.${i}`).expect(401);
    await login(user.email, "198.51.100.200").expect(429);
  });

  it("one email being blocked doesn't block anyone else", async () => {
    const ann = await signUp("Ann");
    const bob = await signUp("Bob");
    for (let i = 0; i < 11; i++) await login(ann.user.email);
    await login(bob.user.email, "203.0.113.1", "password123").expect(200);
  });

  it("caps one IP at 30 login attempts, whatever the emails", async () => {
    for (let i = 0; i < 30; i++) await login(`nobody${i}@test.dev`, "203.0.113.7").expect(401);
    await login("someone-new@test.dev", "203.0.113.7").expect(429);
    await login("someone-new@test.dev", "203.0.113.8").expect(401); // a different IP is fine
  });

  it("limits sign-ups per IP", async () => {
    const register = (i: number) =>
      request(app)
        .post("/api/auth/register")
        .set(from("203.0.113.9"))
        .send({ name: `User ${i}`, email: `user${i}@test.dev`, password: "password123" });
    for (let i = 0; i < 10; i++) await register(i).expect(201);
    await register(10).expect(429);
  });

  it("sends at most 3 reset emails per address per hour", async () => {
    const { user } = await signUp("Ann");
    const forgot = (ip: string) => request(app).post("/api/auth/forgot-password").set(from(ip)).send({ email: user.email });
    for (let i = 0; i < 3; i++) await forgot(`192.0.2.${i}`).expect(204);
    const blocked = await forgot("192.0.2.99").expect(429);
    expect(blocked.body.error).toMatch(/minutes/);
  });

  it("the counter resets when the window ends", async () => {
    const { user } = await signUp("Ann");
    for (let i = 0; i < 10; i++) await login(user.email).expect(401);
    await login(user.email).expect(429);
    // Fast-forward: make the counter expire now instead of in 15 minutes.
    await redis.del(`ratelimit:login:email:${user.email}`);
    await login(user.email, "203.0.113.1", "password123").expect(200);
  });
});

describe("when Redis is down", () => {
  afterEach(async () => {
    await connectRedis(); // put it back for the next test
  });

  it("logins and permission checks still work, without the cache or the limits", async () => {
    const owner = await signUp("Owner");
    const res = await owner.agent.post("/api/workspaces").send({ name: "Still up" }).expect(201);

    redis.disconnect(); // like Redis crashing
    for (let i = 0; i < 12; i++) await login(owner.user.email); // over the limit, but nobody counts
    await login(owner.user.email, "203.0.113.1", "password123").expect(200);
    await owner.agent.get(`/api/workspaces/${res.body.workspace.id}/boards`).expect(200);
  });
});
