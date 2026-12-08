// The Day 3 checkpoint: roles are enforced by the SERVER.
import { beforeEach, describe, expect, it } from "vitest";
import { type TestUser, addMember, createWorkspace, signUp } from "./helpers.js";

// One workspace with one user per role, rebuilt before every test
// (setup.ts empties the database before each test, then this runs).
let owner: TestUser;
let admin: TestUser;
let member: TestUser;
let viewer: TestUser;
let workspaceId: string;

beforeEach(async () => {
  owner = await signUp("Olivia");
  admin = await signUp("Adam");
  member = await signUp("Maya");
  viewer = await signUp("Victor");
  workspaceId = await createWorkspace(owner);
  await addMember(owner, workspaceId, admin, "ADMIN");
  await addMember(owner, workspaceId, member, "MEMBER");
  await addMember(owner, workspaceId, viewer, "VIEWER");
});

const boardsUrl = () => `/api/workspaces/${workspaceId}/boards`;
const memberUrl = (u: TestUser) => `/api/workspaces/${workspaceId}/members/${u.user.id}`;

describe("workspace details", () => {
  it("tell each member their role and permissions", async () => {
    const res = await viewer.agent.get(`/api/workspaces/${workspaceId}`).expect(200);
    expect(res.body.workspace.role).toBe("VIEWER");
    expect(res.body.workspace.permissions).not.toContain("board:create");

    const asMember = await member.agent.get(`/api/workspaces/${workspaceId}`).expect(200);
    expect(asMember.body.workspace.permissions).toContain("board:create");
  });
});

describe("boards", () => {
  it("a VIEWER cannot create a board → 403", async () => {
    await viewer.agent.post(boardsUrl()).send({ name: "Roadmap" }).expect(403);
  });

  it("a MEMBER can create a board, and a VIEWER can see it", async () => {
    await member.agent.post(boardsUrl()).send({ name: "Roadmap" }).expect(201);

    const res = await viewer.agent.get(boardsUrl()).expect(200);
    expect(res.body.boards.map((b: { name: string }) => b.name)).toEqual(["Roadmap"]);
  });
});

describe("changing roles", () => {
  it("an ADMIN can turn a MEMBER into a VIEWER", async () => {
    const res = await admin.agent.patch(memberUrl(member)).send({ role: "VIEWER" }).expect(200);
    expect(res.body.member).toMatchObject({ role: "VIEWER", user: { id: member.user.id } });
  });

  it("an ADMIN cannot change the OWNER's role, another admin's, or their own", async () => {
    await admin.agent.patch(memberUrl(owner)).send({ role: "VIEWER" }).expect(403);
    await admin.agent.patch(memberUrl(admin)).send({ role: "MEMBER" }).expect(403);
  });

  it("an ADMIN cannot promote anyone to ADMIN; the OWNER can", async () => {
    await admin.agent.patch(memberUrl(member)).send({ role: "ADMIN" }).expect(403);
    await owner.agent.patch(memberUrl(member)).send({ role: "ADMIN" }).expect(200);
  });

  it("a MEMBER cannot change roles at all", async () => {
    await member.agent.patch(memberUrl(viewer)).send({ role: "MEMBER" }).expect(403);
  });

  it("a new role applies on the very next request", async () => {
    await viewer.agent.post(boardsUrl()).send({ name: "Before" }).expect(403);
    await owner.agent.patch(memberUrl(viewer)).send({ role: "MEMBER" }).expect(200);
    await viewer.agent.post(boardsUrl()).send({ name: "After" }).expect(201);
  });
});

describe("removing members", () => {
  it("a removed member loses access immediately", async () => {
    await admin.agent.delete(memberUrl(member)).expect(204);
    await member.agent.get(`/api/workspaces/${workspaceId}`).expect(404);
  });

  it("nobody can remove the OWNER", async () => {
    await admin.agent.delete(memberUrl(owner)).expect(403);
    await owner.agent.delete(memberUrl(owner)).expect(403);
  });

  it("returns 404 for a user who isn't in the workspace", async () => {
    const stranger = await signUp("Stranger");
    await owner.agent.delete(memberUrl(stranger)).expect(404);
  });
});
