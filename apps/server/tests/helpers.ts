import request from "supertest";
import { app } from "../src/app.js";

// The agent keeps the auth cookies, so it acts as this user's browser.
export async function signUp(name: string) {
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/register")
    .send({ name, email: `${name.toLowerCase()}@test.dev`, password: "password123" })
    .expect(201);
  // "name=value" pairs, for clients that aren't the agent (like a socket).
  const setCookie = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  const cookie = setCookie.map((c) => c.split(";")[0]).join("; ");
  return { agent, cookie, user: res.body.user as { id: string; email: string; name: string } };
}

export type TestUser = Awaited<ReturnType<typeof signUp>>;

export async function createWorkspace(owner: TestUser, name = "Test Workspace"): Promise<string> {
  const res = await owner.agent.post("/api/workspaces").send({ name }).expect(201);
  return res.body.workspace.id;
}

export function tokenFromInviteUrl(inviteUrl: string): string {
  return new URL(inviteUrl).pathname.split("/").pop()!;
}

// Goes through the real invite + accept flow.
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
