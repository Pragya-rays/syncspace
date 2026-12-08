import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { addMember, createWorkspace, signUp } from "./helpers.js";

describe("workspaces", () => {
  it("makes the creator the OWNER", async () => {
    const alice = await signUp("Alice");

    const res = await alice.agent
      .post("/api/workspaces")
      .send({ name: "Acme Team!" })
      .expect(201);

    expect(res.body.workspace).toMatchObject({ name: "Acme Team!", role: "OWNER" });
    expect(res.body.workspace.slug).toMatch(/^acme-team-[0-9a-f]{6}$/);
  });

  it("starts with a ready-made board when created from a template", async () => {
    const alice = await signUp("Alice");

    const res = await alice.agent
      .post("/api/workspaces")
      .send({ name: "Launch crew", template: "product-sprint" })
      .expect(201);

    const boards = await alice.agent.get(`/api/workspaces/${res.body.workspace.id}/boards`).expect(200);
    expect(boards.body.boards.map((b: { name: string }) => b.name)).toEqual(["Sprint board"]);

    const columns = await prisma.column.findMany({
      where: { boardId: boards.body.boards[0].id },
      orderBy: { position: "asc" },
      include: { _count: { select: { tasks: true } } },
    });
    expect(columns.map((c) => c.name)).toEqual(["Backlog", "This sprint", "In review", "Shipped"]);
    expect(columns[0]._count.tasks).toBe(2);
  });

  it("starts empty without a template, and rejects unknown templates", async () => {
    const alice = await signUp("Alice");
    const workspaceId = await createWorkspace(alice);
    const boards = await alice.agent.get(`/api/workspaces/${workspaceId}/boards`).expect(200);
    expect(boards.body.boards).toEqual([]);

    await alice.agent.post("/api/workspaces").send({ name: "X", template: "nope" }).expect(400);
  });

  it("lists only the workspaces the user belongs to", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    await createWorkspace(alice, "Alice's");
    await createWorkspace(bob, "Bob's");

    const res = await alice.agent.get("/api/workspaces").expect(200);

    expect(res.body.workspaces.map((w: { name: string }) => w.name)).toEqual(["Alice's"]);
  });

  // Tenant isolation: knowing a workspace's id must not be enough to read it.
  it("hides a workspace from non-members with a 404", async () => {
    const alice = await signUp("Alice");
    const mallory = await signUp("Mallory");
    const workspaceId = await createWorkspace(alice);

    await mallory.agent.get(`/api/workspaces/${workspaceId}`).expect(404);
    await mallory.agent.get(`/api/workspaces/${workspaceId}/members`).expect(404);
    await mallory.agent.get(`/api/workspaces/${workspaceId}/boards`).expect(404);
    // Same answer as for an id that doesn't exist at all:
    await mallory.agent.get("/api/workspaces/does-not-exist").expect(404);
  });

  it("requires login", async () => {
    const alice = await signUp("Alice");
    await alice.agent.post("/api/auth/logout").expect(204);
    await alice.agent.get("/api/workspaces").expect(401);
  });

  it("lets ADMIN rename but only OWNER delete", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const workspaceId = await createWorkspace(alice);
    await addMember(alice, workspaceId, bob, "ADMIN");

    await bob.agent.patch(`/api/workspaces/${workspaceId}`).send({ name: "Renamed" }).expect(200);
    await bob.agent.delete(`/api/workspaces/${workspaceId}`).expect(403);
    await alice.agent.delete(`/api/workspaces/${workspaceId}`).expect(204);
    await alice.agent.get(`/api/workspaces/${workspaceId}`).expect(404);
  });

  it("does not let a MEMBER rename the workspace", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const workspaceId = await createWorkspace(alice);
    await addMember(alice, workspaceId, bob, "MEMBER");

    const res = await bob.agent
      .patch(`/api/workspaces/${workspaceId}`)
      .send({ name: "Hacked" })
      .expect(403);
    expect(res.body.error).toBe("You don't have permission to do this");
  });
});
