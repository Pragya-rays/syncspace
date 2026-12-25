import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { type TestUser, addMember, createWorkspace, signUp } from "./helpers.js";

let owner: TestUser;
let member: TestUser;
let viewer: TestUser;
let workspaceId: string;
let boardId: string;
let taskId: string;

const commentsUrl = (workspace = workspaceId, board = boardId) =>
  `/api/workspaces/${workspace}/boards/${board}/tasks/${taskId}/comments`;

beforeEach(async () => {
  owner = await signUp("Olivia");
  member = await signUp("Maya");
  viewer = await signUp("Victor");
  workspaceId = await createWorkspace(owner);
  await addMember(owner, workspaceId, member, "MEMBER");
  await addMember(owner, workspaceId, viewer, "VIEWER");

  const boardsUrl = `/api/workspaces/${workspaceId}/boards`;
  boardId = (await owner.agent.post(boardsUrl).send({ name: "Sprint" }).expect(201)).body.board.id;
  const { board } = (await owner.agent.get(`${boardsUrl}/${boardId}`).expect(200)).body;
  const task = await owner.agent
    .post(`${boardsUrl}/${boardId}/tasks`)
    .send({ columnId: board.columns[0].id, title: "Write spec" })
    .expect(201);
  taskId = task.body.task.id;
});

describe("adding a comment", () => {
  it("saves it with its author, without exposing their email", async () => {
    const res = await member.agent.post(commentsUrl()).send({ body: "  Looks good  " }).expect(201);
    expect(res.body.comment).toMatchObject({ body: "Looks good" });
    expect(res.body.comment.author).toEqual({ id: member.user.id, name: "Maya", avatarUrl: null });
  });

  it("rejects empty and overly long comments", async () => {
    await member.agent.post(commentsUrl()).send({ body: "   " }).expect(400);
    await member.agent.post(commentsUrl()).send({ body: "a".repeat(2001) }).expect(400);
  });

  it("is not allowed for viewers", async () => {
    await viewer.agent.post(commentsUrl()).send({ body: "Hi" }).expect(403);
  });
});

describe("listing comments", () => {
  it("returns them newest first, to viewers too", async () => {
    await member.agent.post(commentsUrl()).send({ body: "First" }).expect(201);
    await owner.agent.post(commentsUrl()).send({ body: "Second" }).expect(201);
    const res = await viewer.agent.get(commentsUrl()).expect(200);
    expect(res.body.comments.map((c: { body: string }) => c.body)).toEqual(["Second", "First"]);
    expect(res.body.nextBefore).toBeNull();
  });

  it("returns 30 at a time", async () => {
    await prisma.comment.createMany({
      data: Array.from({ length: 31 }, (_, i) => ({
        body: `Comment ${i}`,
        taskId,
        authorId: owner.user.id,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
      })),
    });
    const first = (await owner.agent.get(commentsUrl()).expect(200)).body;
    expect(first.comments).toHaveLength(30);
    const second = (await owner.agent.get(commentsUrl()).query({ before: first.nextBefore }).expect(200)).body;
    expect(second.comments.map((c: { body: string }) => c.body)).toEqual(["Comment 0"]);
    expect(second.nextBefore).toBeNull();
  });
});

describe("changing a comment", () => {
  let commentUrl: string;

  beforeEach(async () => {
    const res = await member.agent.post(commentsUrl()).send({ body: "Frist" }).expect(201);
    commentUrl = `${commentsUrl()}/${res.body.comment.id}`;
  });

  it("lets the author edit it", async () => {
    const res = await member.agent.patch(commentUrl).send({ body: " First " }).expect(200);
    expect(res.body.comment).toMatchObject({ body: "First", author: { id: member.user.id } });
    await member.agent.patch(commentUrl).send({ body: " " }).expect(400);
  });

  it("lets the author delete it", async () => {
    await member.agent.delete(commentUrl).expect(204);
    expect((await member.agent.get(commentsUrl()).expect(200)).body.comments).toEqual([]);
    await member.agent.delete(commentUrl).expect(404);
  });

  it("is refused for everyone else, even the owner", async () => {
    await owner.agent.patch(commentUrl).send({ body: "Changed" }).expect(403);
    await owner.agent.delete(commentUrl).expect(403);
    const { comments } = (await owner.agent.get(commentsUrl()).expect(200)).body;
    expect(comments.map((c: { body: string }) => c.body)).toEqual(["Frist"]);
  });

  it("is refused for an author who is now a viewer", async () => {
    await owner.agent
      .patch(`/api/workspaces/${workspaceId}/members/${member.user.id}`)
      .send({ role: "VIEWER" })
      .expect(200);
    await member.agent.patch(commentUrl).send({ body: "Changed" }).expect(403);
    await member.agent.delete(commentUrl).expect(403);
  });

  it("only works through the card's own workspace", async () => {
    const otherWorkspace = await createWorkspace(member, "Other");
    const wrongUrl = commentUrl.replace(workspaceId, otherWorkspace);
    await member.agent.patch(wrongUrl).send({ body: "Changed" }).expect(404);
    await member.agent.delete(wrongUrl).expect(404);
  });
});

describe("tenant isolation", () => {
  it("hides a card's comments from other workspaces and boards", async () => {
    const outsider = await signUp("Mallory");
    const otherWorkspace = await createWorkspace(outsider, "Other");
    await outsider.agent.get(commentsUrl()).expect(404);
    // Her own workspace id with our board and card.
    await outsider.agent.get(commentsUrl(otherWorkspace)).expect(404);
    await outsider.agent.post(commentsUrl(otherWorkspace)).send({ body: "Hi" }).expect(404);

    const otherBoard = await owner.agent
      .post(`/api/workspaces/${workspaceId}/boards`)
      .send({ name: "Second" })
      .expect(201);
    await owner.agent.get(commentsUrl(workspaceId, otherBoard.body.board.id)).expect(404);
  });
});
