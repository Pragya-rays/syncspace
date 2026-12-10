import { beforeEach, describe, expect, it } from "vitest";
import { redis } from "../src/lib/redis.js";
import { roleKey } from "../src/lib/role-cache.js";
import { type TestUser, addMember, createWorkspace, signUp } from "./helpers.js";

let owner: TestUser;
let member: TestUser;
let workspaceId: string;
let boardsUrl: string;

beforeEach(async () => {
  owner = await signUp("Owner");
  member = await signUp("Member");
  workspaceId = await createWorkspace(owner);
  await addMember(owner, workspaceId, member, "MEMBER");
  boardsUrl = `/api/workspaces/${workspaceId}/boards`;
});

describe("role cache", () => {
  it("remembers a role after the first request", async () => {
    expect(await redis.get(roleKey(workspaceId, member.user.id))).toBeNull();
    await member.agent.get(boardsUrl).expect(200);
    expect(await redis.get(roleKey(workspaceId, member.user.id))).toBe("MEMBER");
    expect(await redis.ttl(roleKey(workspaceId, member.user.id))).toBeGreaterThan(0);
  });

  it("a demotion applies to the very next request", async () => {
    await member.agent.post(boardsUrl).send({ name: "Mine" }).expect(201); // role now cached

    await owner.agent.patch(`/api/workspaces/${workspaceId}/members/${member.user.id}`).send({ role: "VIEWER" }).expect(200);
    await member.agent.post(boardsUrl).send({ name: "Not any more" }).expect(403);
    expect(await redis.get(roleKey(workspaceId, member.user.id))).toBe("VIEWER");
  });

  it("a removed member is locked out on the very next request", async () => {
    await member.agent.get(boardsUrl).expect(200);
    await owner.agent.delete(`/api/workspaces/${workspaceId}/members/${member.user.id}`).expect(204);
    await member.agent.get(boardsUrl).expect(404);
  });

  it("deleting the workspace clears everyone's cached role", async () => {
    await owner.agent.get(boardsUrl).expect(200);
    await member.agent.get(boardsUrl).expect(200);
    await owner.agent.delete(`/api/workspaces/${workspaceId}`).expect(204);
    expect(await redis.exists(roleKey(workspaceId, owner.user.id), roleKey(workspaceId, member.user.id))).toBe(0);
    await member.agent.get(boardsUrl).expect(404);
  });

  it("doesn't cache 'not a member', so accepting an invite works at once", async () => {
    const newcomer = await signUp("Newcomer");
    const url = `/api/workspaces/${workspaceId}/boards`;
    await newcomer.agent.get(url).expect(404);
    await addMember(owner, workspaceId, newcomer, "VIEWER");
    await newcomer.agent.get(url).expect(200);
  });

  it("falls back to Postgres if a cached value is garbage", async () => {
    await redis.set(roleKey(workspaceId, member.user.id), "SUPERUSER");
    await member.agent.post(boardsUrl).send({ name: "Fine" }).expect(201);
    expect(await redis.get(roleKey(workspaceId, member.user.id))).toBe("MEMBER");
  });
});
