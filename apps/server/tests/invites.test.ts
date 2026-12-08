import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { addMember, createWorkspace, signUp, tokenFromInviteUrl } from "./helpers.js";

describe("invites", () => {
  it("adds the invited user with the invited role", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const workspaceId = await createWorkspace(alice);

    const invite = await alice.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: "BOB@test.dev", role: "VIEWER" }) // email is normalized
      .expect(201);
    expect(invite.body.invite).toMatchObject({ email: "bob@test.dev", role: "VIEWER" });
    expect(invite.body.invite).not.toHaveProperty("tokenHash");

    const token = tokenFromInviteUrl(invite.body.inviteUrl);
    const accept = await bob.agent.post(`/api/invites/${token}/accept`).expect(200);
    expect(accept.body.workspace).toMatchObject({ id: workspaceId, role: "VIEWER" });

    const members = await alice.agent.get(`/api/workspaces/${workspaceId}/members`).expect(200);
    expect(members.body.members.map((m: { role: string }) => m.role)).toEqual(["OWNER", "VIEWER"]);
  });

  it("can be previewed without logging in", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const workspaceId = await createWorkspace(alice, "Acme");
    const invite = await alice.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: bob.user.email, role: "VIEWER" })
      .expect(201);
    const token = tokenFromInviteUrl(invite.body.inviteUrl);

    const preview = await request(app).get(`/api/invites/${token}`).expect(200);
    expect(preview.body.invite).toMatchObject({
      email: "bob@test.dev",
      role: "VIEWER",
      status: "pending",
      workspace: { name: "Acme" },
      invitedBy: { name: "Alice" },
    });

    await bob.agent.post(`/api/invites/${token}/accept`).expect(200);
    const after = await request(app).get(`/api/invites/${token}`).expect(200);
    expect(after.body.invite.status).toBe("accepted");

    await request(app).get("/api/invites/not-a-real-token").expect(404);
  });

  it("can't be accepted by someone logged in with a different email", async () => {
    const alice = await signUp("Alice");
    const mallory = await signUp("Mallory");
    const workspaceId = await createWorkspace(alice);

    const invite = await alice.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: "bob@test.dev" })
      .expect(201);

    const token = tokenFromInviteUrl(invite.body.inviteUrl);
    await mallory.agent.post(`/api/invites/${token}/accept`).expect(403);
  });

  it("works only once", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const workspaceId = await createWorkspace(alice);
    const invite = await alice.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: bob.user.email })
      .expect(201);
    const token = tokenFromInviteUrl(invite.body.inviteUrl);

    await bob.agent.post(`/api/invites/${token}/accept`).expect(200);
    await bob.agent.post(`/api/invites/${token}/accept`).expect(410);
  });

  it("stops working when revoked", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const workspaceId = await createWorkspace(alice);
    const invite = await alice.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: bob.user.email })
      .expect(201);

    await alice.agent
      .delete(`/api/workspaces/${workspaceId}/invites/${invite.body.invite.id}`)
      .expect(204);

    const token = tokenFromInviteUrl(invite.body.inviteUrl);
    await bob.agent.post(`/api/invites/${token}/accept`).expect(404);
  });

  it("can't be created by a MEMBER", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const workspaceId = await createWorkspace(alice);
    await addMember(alice, workspaceId, bob, "MEMBER");

    await bob.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: "carol@test.dev" })
      .expect(403);
  });

  it("lets an ADMIN invite members but not other admins", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const workspaceId = await createWorkspace(alice);
    await addMember(alice, workspaceId, bob, "ADMIN");

    await bob.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: "carol@test.dev", role: "MEMBER" })
      .expect(201);
    await bob.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: "dave@test.dev", role: "ADMIN" })
      .expect(403);
  });

  it("rejects OWNER as an invite role", async () => {
    const alice = await signUp("Alice");
    const workspaceId = await createWorkspace(alice);

    await alice.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: "bob@test.dev", role: "OWNER" })
      .expect(400);
  });

  it("refuses to invite someone who is already a member", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const workspaceId = await createWorkspace(alice);
    await addMember(alice, workspaceId, bob, "MEMBER");

    await alice.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: bob.user.email })
      .expect(409);
  });
});
