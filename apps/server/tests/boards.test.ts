import { beforeEach, describe, expect, it } from "vitest";
import { type TestUser, addMember, createWorkspace, signUp } from "./helpers.js";

let owner: TestUser;
let member: TestUser;
let viewer: TestUser;
let workspaceId: string;
let boardId: string;
let columns: { id: string; name: string }[]; // To Do, In Progress, Done

beforeEach(async () => {
  owner = await signUp("Olivia");
  member = await signUp("Maya");
  viewer = await signUp("Victor");
  workspaceId = await createWorkspace(owner);
  await addMember(owner, workspaceId, member, "MEMBER");
  await addMember(owner, workspaceId, viewer, "VIEWER");

  const res = await owner.agent.post(`/api/workspaces/${workspaceId}/boards`).send({ name: "Sprint" }).expect(201);
  boardId = res.body.board.id;
  columns = (await owner.agent.get(boardUrl()).expect(200)).body.board.columns;
});

const boardUrl = () => `/api/workspaces/${workspaceId}/boards/${boardId}`;
const tasksUrl = () => `${boardUrl()}/tasks`;
const columnsUrl = () => `${boardUrl()}/columns`;

async function addCard(user: TestUser, columnIndex: number, title: string): Promise<string> {
  const res = await user.agent.post(tasksUrl()).send({ columnId: columns[columnIndex]!.id, title }).expect(201);
  return res.body.task.id;
}

// Card titles per column, e.g. [["A", "B"], [], ["C"]].
async function layout(user: TestUser = owner): Promise<string[][]> {
  const res = await user.agent.get(boardUrl()).expect(200);
  return res.body.board.columns.map((c: { tasks: { title: string }[] }) => c.tasks.map((t) => t.title));
}

describe("reading a board", () => {
  it("returns its columns in order, each with its cards", async () => {
    await addCard(member, 0, "Write spec");
    const res = await viewer.agent.get(boardUrl()).expect(200);
    expect(res.body.board.name).toBe("Sprint");
    expect(res.body.board.columns.map((c: { name: string }) => c.name)).toEqual(["To Do", "In Progress", "Done"]);
    expect(res.body.board.columns[0].tasks[0]).toMatchObject({ title: "Write spec", priority: "MEDIUM", assignee: null });
  });

  it("hides another workspace's board, even from a member of this one", async () => {
    const outsider = await signUp("Mallory");
    const otherWorkspace = await createWorkspace(outsider, "Other");
    // Her own workspace id with our board id.
    await outsider.agent.get(`/api/workspaces/${otherWorkspace}/boards/${boardId}`).expect(404);
    await outsider.agent.get(boardUrl()).expect(404);
  });
});

describe("cards", () => {
  it("are added to the bottom of their column", async () => {
    await addCard(member, 0, "A");
    await addCard(member, 0, "B");
    expect(await layout()).toEqual([["A", "B"], [], []]);
  });

  it("can be edited: priority, due date, assignee, description", async () => {
    const id = await addCard(member, 0, "A");
    const res = await member.agent
      .patch(`${tasksUrl()}/${id}`)
      .send({ priority: "HIGH", dueDate: "2026-12-31", assigneeId: member.user.id, description: "Details" })
      .expect(200);
    expect(res.body.task).toMatchObject({
      priority: "HIGH",
      dueDate: "2026-12-31T00:00:00.000Z",
      description: "Details",
      assignee: { id: member.user.id, name: "Maya" },
    });

    // null clears a field again.
    const cleared = await member.agent.patch(`${tasksUrl()}/${id}`).send({ dueDate: null, assigneeId: null }).expect(200);
    expect(cleared.body.task).toMatchObject({ dueDate: null, assignee: null });
  });

  it("can't be assigned to someone outside the workspace", async () => {
    const outsider = await signUp("Mallory");
    const id = await addCard(member, 0, "A");
    await member.agent.patch(`${tasksUrl()}/${id}`).send({ assigneeId: outsider.user.id }).expect(400);
  });

  it("are read-only for viewers", async () => {
    const id = await addCard(member, 0, "A");
    await viewer.agent.post(tasksUrl()).send({ columnId: columns[0]!.id, title: "Nope" }).expect(403);
    await viewer.agent.patch(`${tasksUrl()}/${id}`).send({ title: "Nope" }).expect(403);
    await viewer.agent.post(`${tasksUrl()}/${id}/move`).send({ columnId: columns[1]!.id, afterId: null }).expect(403);
    await viewer.agent.delete(`${tasksUrl()}/${id}`).expect(403);
  });

  it("can be deleted", async () => {
    const id = await addCard(member, 0, "A");
    await member.agent.delete(`${tasksUrl()}/${id}`).expect(204);
    expect(await layout()).toEqual([[], [], []]);
  });
});

describe("moving cards", () => {
  it("moves a card to another column, at the top or after a given card", async () => {
    const a = await addCard(member, 0, "A");
    const b = await addCard(member, 0, "B");
    const c = await addCard(member, 1, "C");

    await member.agent.post(`${tasksUrl()}/${a}/move`).send({ columnId: columns[1]!.id, afterId: null }).expect(200);
    expect(await layout()).toEqual([["B"], ["A", "C"], []]);

    await member.agent.post(`${tasksUrl()}/${b}/move`).send({ columnId: columns[1]!.id, afterId: a }).expect(200);
    expect(await layout()).toEqual([[], ["A", "B", "C"], []]);

    // Within the same column: C to the top.
    await member.agent.post(`${tasksUrl()}/${c}/move`).send({ columnId: columns[1]!.id, afterId: null }).expect(200);
    expect(await layout()).toEqual([[], ["C", "A", "B"], []]);
  });

  it("keeps the right order after many moves into the same gap (renumbering)", async () => {
    const first = await addCard(member, 0, "first");
    await addCard(member, 0, "last");
    // Halving the same gap 60 times forces at least one renumber.
    const titles: string[] = [];
    for (let i = 0; i < 60; i++) {
      const id = await addCard(member, 2, `n${i}`);
      await member.agent.post(`${tasksUrl()}/${id}/move`).send({ columnId: columns[0]!.id, afterId: first }).expect(200);
      titles.unshift(`n${i}`);
    }
    expect((await layout())[0]).toEqual(["first", ...titles, "last"]);
  }, 120_000);

  it("answers 409 when the card to drop after has gone", async () => {
    const a = await addCard(member, 0, "A");
    const b = await addCard(member, 0, "B");
    await member.agent.delete(`${tasksUrl()}/${b}`).expect(204);
    await member.agent.post(`${tasksUrl()}/${a}/move`).send({ columnId: columns[1]!.id, afterId: b }).expect(409);
  });

  it("can't move a card into another board's column", async () => {
    const a = await addCard(member, 0, "A");
    const other = await owner.agent.post(`/api/workspaces/${workspaceId}/boards`).send({ name: "Other" }).expect(201);
    const otherBoard = await owner.agent.get(`/api/workspaces/${workspaceId}/boards/${other.body.board.id}`).expect(200);
    const foreignColumn = otherBoard.body.board.columns[0].id;
    await member.agent.post(`${tasksUrl()}/${a}/move`).send({ columnId: foreignColumn, afterId: null }).expect(404);
  });
});

describe("columns", () => {
  it("can be added, renamed, reordered and deleted by an admin or owner", async () => {
    const res = await owner.agent.post(columnsUrl()).send({ name: "Blocked" }).expect(201);
    const blocked = res.body.column.id;
    await owner.agent.patch(`${columnsUrl()}/${blocked}`).send({ name: "On hold" }).expect(200);
    // Move "On hold" right after "To Do".
    await owner.agent.post(`${columnsUrl()}/${blocked}/move`).send({ afterId: columns[0]!.id }).expect(200);

    const board = await owner.agent.get(boardUrl()).expect(200);
    expect(board.body.board.columns.map((c: { name: string }) => c.name)).toEqual([
      "To Do",
      "On hold",
      "In Progress",
      "Done",
    ]);

    await owner.agent.delete(`${columnsUrl()}/${blocked}`).expect(204);
  });

  it("can't be changed by members", async () => {
    await member.agent.post(columnsUrl()).send({ name: "Mine" }).expect(403);
    await member.agent.post(`${columnsUrl()}/${columns[2]!.id}/move`).send({ afterId: null }).expect(403);
  });

  it("take their cards with them when deleted", async () => {
    await addCard(member, 0, "A");
    await owner.agent.delete(`${columnsUrl()}/${columns[0]!.id}`).expect(204);
    expect(await layout()).toEqual([[], []]);
  });
});
