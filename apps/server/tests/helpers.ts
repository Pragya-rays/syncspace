// Small helpers so each test reads like a story ("Alice invites Bob as a viewer")
// instead of a wall of HTTP calls.
import request from "supertest";
import { app } from "../src/app.js";

/**
 * Registers a new user. Returns their profile and a supertest AGENT: like a
 * browser, an agent keeps the cookies it receives (our auth tokens) and sends
 * them with every later request. So `alice.agent.get(...)` is "Alice's browser".
 */
export async function signUp(name: string) {
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/register")
    .send({ name, email: `${name.toLowerCase()}@test.dev`, password: "password123" })
    .expect(201);
  return { agent, user: res.body.user as { id: string; email: string; name: string } };
}

export type TestUser = Awaited<ReturnType<typeof signUp>>;

/** `owner` creates a workspace (and so becomes its OWNER). Returns its id. */
export async function createWorkspace(owner: TestUser, name = "Test Workspace"): Promise<string> {
  const res = await owner.agent.post("/api/workspaces").send({ name }).expect(201);
  return res.body.workspace.id;
}

/** Pulls the token out of ".../invites/<token>". */
export function tokenFromInviteUrl(inviteUrl: string): string {
  return new URL(inviteUrl).pathname.split("/").pop()!;
}

/** Adds `member` to the workspace through the real invite + accept flow. */
export async function addMember(
  inviter: TestUser,
  workspaceId: string,
  member: TestUser,
  role: "ADMIN" | "MEMBER" | "VIEWER",
) {
  const res = await inviter.agent
    .post(`/api/workspaces/${workspaceId}/invites`)
    .send({ email: member.user.email, role })
    .expect(201);
  await member.agent.post(`/api/invites/${tokenFromInviteUrl(res.body.inviteUrl)}/accept`).expect(200);
}
