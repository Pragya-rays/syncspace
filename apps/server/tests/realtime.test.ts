import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { type Socket, io as connect } from "socket.io-client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { redis } from "../src/lib/redis.js";
import type { ClientToServerEvents, JoinResult, ServerToClientEvents } from "../src/realtime/events.js";
import { SOCKET_PATH, attachRealtime, closeRealtime, createRealtimeServer } from "../src/realtime/realtime.js";
import { type TestUser, addMember, createWorkspace, signUp } from "./helpers.js";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

// Two API servers, like two copies running behind a load balancer. The REST calls in these
// tests all go to the first one (`app` broadcasts through it); sockets can connect to either.
let url: string;
let urlB: string;
const clients: Client[] = [];

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, resolve));
  return `http://localhost:${(server.address() as AddressInfo).port}`;
}

beforeAll(async () => {
  const server = createServer(app);
  const io = attachRealtime(server);
  url = await listen(server);
  const serverB = createServer(app);
  createRealtimeServer(serverB);
  urlB = await listen(serverB);

  // Wait until both have subscribed to Redis, or the first broadcasts could miss server B.
  for (let i = 0; (await io.of("/").adapter.serverCount()) < 2; i++) {
    if (i > 50) throw new Error("the two servers never saw each other through Redis");
    await new Promise((r) => setTimeout(r, 100));
  }
});

afterEach(() => {
  for (const c of clients.splice(0)) c.disconnect();
});

afterAll(async () => {
  await closeRealtime();
});

function open(cookie?: string, server = url): Client {
  const client: Client = connect(server, {
    path: SOCKET_PATH,
    addTrailingSlash: false,
    transports: ["websocket"],
    extraHeaders: cookie ? { cookie } : {},
    reconnection: false,
  });
  clients.push(client);
  return client;
}

async function connectAs(user: TestUser, server = url): Promise<Client> {
  const client = open(user.cookie, server);
  await new Promise<void>((resolve, reject) => {
    client.once("connect", resolve);
    client.once("connect_error", reject);
  });
  return client;
}

function join(client: Client, boardId: string): Promise<JoinResult> {
  return client.emitWithAck("board:join", boardId);
}

// Resolves with the next payload of `event`, or fails after `ms`.
function next<E extends keyof ServerToClientEvents>(client: Client, event: E, ms = 3000) {
  return new Promise<Parameters<ServerToClientEvents[E]>[0]>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${event} within ${ms} ms`)), ms);
    // @ts-expect-error: socket.io-client can't follow a generic event name.
    client.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

// Fails if `event` arrives within `ms`.
async function nothing(client: Client, event: keyof ServerToClientEvents, ms = 400) {
  let got = false;
  const mark = () => (got = true);
  client.on(event, mark);
  await new Promise((r) => setTimeout(r, ms));
  client.off(event, mark);
  expect(got, `${event} should not have been sent`).toBe(false);
}

// Resolves once a presence:update lists exactly these names (sorted, like the server sends them).
function viewers(client: Client, ...names: string[]) {
  const want = names.join(", ");
  return new Promise<void>((resolve, reject) => {
    let last = "(no update)";
    const timer = setTimeout(() => {
      client.off("presence:update", onUpdate);
      reject(new Error(`expected viewers "${want}", last update was "${last}"`));
    }, 3000);
    const onUpdate = ({ viewers }: { viewers: { name: string }[] }) => {
      last = viewers.map((v) => v.name).join(", ");
      if (last !== want) return;
      clearTimeout(timer);
      client.off("presence:update", onUpdate);
      resolve();
    };
    client.on("presence:update", onUpdate);
  });
}

let owner: TestUser;
let member: TestUser;
let workspaceId: string;
let boardId: string;
let columnIds: string[];

beforeEach(async () => {
  owner = await signUp("Owner");
  member = await signUp("Member");
  workspaceId = await createWorkspace(owner);
  await addMember(owner, workspaceId, member, "MEMBER");

  const base = `/api/workspaces/${workspaceId}/boards`;
  boardId = (await owner.agent.post(base).send({ name: "Sprint" }).expect(201)).body.board.id;
  columnIds = [];
  for (const name of ["To do", "Done"]) {
    const res = await owner.agent.post(`${base}/${boardId}/columns`).send({ name }).expect(201);
    columnIds.push(res.body.column.id);
  }
});

const tasksUrl = () => `/api/workspaces/${workspaceId}/boards/${boardId}/tasks`;

describe("live board updates", () => {
  it("refuses a connection without a login", async () => {
    const client = open();
    const err = await new Promise<Error>((resolve) => client.once("connect_error", resolve));
    expect(err.message).toBe("unauthorized");
  });

  it("refuses a bad or expired access cookie", async () => {
    const client = open("access_token=not-a-real-token");
    const err = await new Promise<Error>((resolve) => client.once("connect_error", resolve));
    expect(err.message).toBe("unauthorized");
  });

  it("won't let a non-member join the board, and says so like a 404", async () => {
    const outsider = await signUp("Outsider");
    const client = await connectAs(outsider);
    expect(await join(client, boardId)).toEqual({ ok: false, error: "Board not found" });
    expect(await join(client, "no-such-board")).toEqual({ ok: false, error: "Board not found" });
  });

  it("a card moved by one user moves for the other, but isn't echoed to the mover", async () => {
    const ownerTab = await connectAs(owner);
    const memberTab = await connectAs(member);
    expect(await join(ownerTab, boardId)).toEqual({ ok: true });
    expect(await join(memberTab, boardId)).toEqual({ ok: true });

    const created = next(memberTab, "task:created");
    const task = (
      await owner.agent.post(tasksUrl()).set("x-socket-id", ownerTab.id!).send({ columnId: columnIds[0], title: "Write scorecard" }).expect(201)
    ).body.task;
    expect((await created).task.title).toBe("Write scorecard");

    const moved = next(memberTab, "task:moved");
    const notEchoed = nothing(ownerTab, "task:moved");
    await owner.agent
      .post(`${tasksUrl()}/${task.id}/move`)
      .set("x-socket-id", ownerTab.id!)
      .send({ columnId: columnIds[1], afterId: null })
      .expect(200);
    const payload = await moved;
    expect(payload).toMatchObject({ boardId, renumbered: false, task: { id: task.id, columnId: columnIds[1] } });
    await notEchoed;
  });

  it("the mover's other tabs still get the update", async () => {
    const tabA = await connectAs(owner);
    const tabB = await connectAs(owner);
    await join(tabA, boardId);
    await join(tabB, boardId);

    const got = next(tabB, "task:created");
    await owner.agent.post(tasksUrl()).set("x-socket-id", tabA.id!).send({ columnId: columnIds[0], title: "Hi" }).expect(201);
    await got;
  });

  it("sends edits, deletes and column changes, and nothing after leaving", async () => {
    const memberTab = await connectAs(member);
    await join(memberTab, boardId);
    const task = (await owner.agent.post(tasksUrl()).send({ columnId: columnIds[0], title: "Draft" }).expect(201)).body.task;

    const updated = next(memberTab, "task:updated");
    await owner.agent.patch(`${tasksUrl()}/${task.id}`).send({ priority: "HIGH" }).expect(200);
    expect((await updated).task.priority).toBe("HIGH");

    const renamed = next(memberTab, "column:updated");
    await owner.agent
      .patch(`/api/workspaces/${workspaceId}/boards/${boardId}/columns/${columnIds[0]}`)
      .send({ name: "Backlog" })
      .expect(200);
    expect((await renamed).column.name).toBe("Backlog");

    const deleted = next(memberTab, "task:deleted");
    await owner.agent.delete(`${tasksUrl()}/${task.id}`).expect(204);
    expect(await deleted).toEqual({ boardId, taskId: task.id });

    memberTab.emit("board:leave", boardId);
    await new Promise((r) => setTimeout(r, 100));
    const quiet = nothing(memberTab, "task:created");
    await owner.agent.post(tasksUrl()).send({ columnId: columnIds[0], title: "After leaving" }).expect(201);
    await quiet;
  });

  it("sends new, edited and deleted comments to the others, but not back to the author's tab", async () => {
    const ownerTab = await connectAs(owner);
    const memberTab = await connectAs(member);
    await join(ownerTab, boardId);
    await join(memberTab, boardId);
    const taskId = (await owner.agent.post(tasksUrl()).send({ columnId: columnIds[0], title: "Draft" }).expect(201)).body
      .task.id;
    const commentsUrl = `${tasksUrl()}/${taskId}/comments`;
    const sender = ["x-socket-id", ownerTab.id!] as const;

    const created = next(memberTab, "comment:created");
    const notEchoed = nothing(ownerTab, "comment:created");
    const { comment } = (await owner.agent.post(commentsUrl).set(...sender).send({ body: "Frist" }).expect(201)).body;
    // The same comment the REST API returned, so no email either.
    expect(await created).toEqual({ boardId, taskId, comment });
    await notEchoed;

    const updated = next(memberTab, "comment:updated");
    await owner.agent.patch(`${commentsUrl}/${comment.id}`).set(...sender).send({ body: "First" }).expect(200);
    expect(await updated).toMatchObject({ boardId, taskId, comment: { id: comment.id, body: "First" } });

    // A refused change isn't announced.
    const quiet = nothing(memberTab, "comment:deleted");
    await member.agent.delete(`${commentsUrl}/${comment.id}`).expect(403);
    await quiet;

    const deleted = next(memberTab, "comment:deleted");
    await owner.agent.delete(`${commentsUrl}/${comment.id}`).set(...sender).expect(204);
    expect(await deleted).toEqual({ boardId, taskId, commentId: comment.id });
  });

  it("a removed member is cut off at once and told why", async () => {
    const memberTab = await connectAs(member);
    await join(memberTab, boardId);

    const revoked = next(memberTab, "access:revoked");
    await owner.agent.delete(`/api/workspaces/${workspaceId}/members/${member.user.id}`).expect(204);
    expect(await revoked).toEqual({ workspaceId });

    const quiet = nothing(memberTab, "task:created");
    await owner.agent.post(tasksUrl()).send({ columnId: columnIds[0], title: "Secret" }).expect(201);
    await quiet;
    // And can't rejoin.
    expect((await join(memberTab, boardId)).ok).toBe(false);
  });

  it("a viewer can watch the board", async () => {
    const viewer = await signUp("Viewer");
    await addMember(owner, workspaceId, viewer, "VIEWER");
    const viewerTab = await connectAs(viewer);
    expect(await join(viewerTab, boardId)).toEqual({ ok: true });

    const got = next(viewerTab, "task:created");
    await member.agent.post(tasksUrl()).send({ columnId: columnIds[0], title: "From member" }).expect(201);
    expect((await got).task.title).toBe("From member");
  });
});

describe("who's viewing the board", () => {
  it("everyone on the board sees who else is there, and who left", async () => {
    const ownerTab = await connectAs(owner);
    const memberTab = await connectAs(member);

    const alone = viewers(ownerTab, "Owner");
    await join(ownerTab, boardId);
    await alone;

    const both = [viewers(ownerTab, "Member", "Owner"), viewers(memberTab, "Member", "Owner")];
    await join(memberTab, boardId);
    await Promise.all(both);

    const left = viewers(ownerTab, "Owner");
    memberTab.emit("board:leave", boardId);
    await left;
  });

  it("lists a user with two tabs once, until both tabs are closed", async () => {
    const memberTab = await connectAs(member);
    const tabA = await connectAs(owner);
    const tabB = await connectAs(owner);
    await join(memberTab, boardId);
    const arrived = viewers(memberTab, "Member", "Owner");
    await join(tabA, boardId);
    await arrived;
    await join(tabB, boardId);

    // Closing one tab still leaves the owner on the board...
    const stillHere = viewers(memberTab, "Member", "Owner");
    tabA.disconnect();
    await stillHere;
    expect(await redis.zcard(`presence:${boardId}`)).toBe(2); // the member's tab and tab B

    // ...closing the last one doesn't.
    const gone = viewers(memberTab, "Member");
    tabB.disconnect();
    await gone;
  });

  it("drops a removed member from the list", async () => {
    const ownerTab = await connectAs(owner);
    const memberTab = await connectAs(member);
    await join(ownerTab, boardId);
    const both = viewers(ownerTab, "Member", "Owner");
    await join(memberTab, boardId);
    await both;

    const gone = viewers(ownerTab, "Owner");
    await owner.agent.delete(`/api/workspaces/${workspaceId}/members/${member.user.id}`).expect(204);
    await gone;
  });

  it("forgets tabs whose server stopped refreshing them (a crashed server)", async () => {
    // A tab of the member's that expired a second ago, as if its server died.
    await redis.zadd(`presence:${boardId}`, Date.now() - 1000, `${member.user.id}:ghost-socket`);

    const ownerTab = await connectAs(owner);
    const onlyOwner = viewers(ownerTab, "Owner");
    await join(ownerTab, boardId);
    await onlyOwner;
    expect(await redis.zrange(`presence:${boardId}`, 0, -1)).toEqual([`${owner.user.id}:${ownerTab.id}`]);
  });
});

describe("two API servers", () => {
  it("a change made through one server reaches viewers on the other", async () => {
    const memberOnB = await connectAs(member, urlB);
    expect(await join(memberOnB, boardId)).toEqual({ ok: true });

    const created = next(memberOnB, "task:created");
    await owner.agent.post(tasksUrl()).send({ columnId: columnIds[0], title: "Across servers" }).expect(201);
    expect((await created).task.title).toBe("Across servers");
  });

  it("viewers on different servers see each other", async () => {
    const ownerOnA = await connectAs(owner, url);
    const memberOnB = await connectAs(member, urlB);
    await join(ownerOnA, boardId);

    const both = [viewers(ownerOnA, "Member", "Owner"), viewers(memberOnB, "Member", "Owner")];
    await join(memberOnB, boardId);
    await Promise.all(both);
  });

  it("removing a member cuts off their tabs on the other server too", async () => {
    const memberOnB = await connectAs(member, urlB);
    await join(memberOnB, boardId);

    const revoked = next(memberOnB, "access:revoked");
    await owner.agent.delete(`/api/workspaces/${workspaceId}/members/${member.user.id}`).expect(204);
    expect(await revoked).toEqual({ workspaceId });

    const quiet = nothing(memberOnB, "task:created");
    await owner.agent.post(tasksUrl()).send({ columnId: columnIds[0], title: "Secret" }).expect(201);
    await quiet;
  });
});
