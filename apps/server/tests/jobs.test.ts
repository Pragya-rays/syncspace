import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Job } from "bullmq";
import { io as connect } from "socket.io-client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type ActivityJob, processActivity } from "../src/jobs/activity.js";
import { runCleanup } from "../src/jobs/cleanup.js";
import { getQueues } from "../src/jobs/queues.js";
import { CLEANUP_SCHEDULE, scheduleCleanup } from "../src/jobs/workers.js";
import { outbox } from "../src/lib/mailer.js";
import { prisma } from "../src/lib/prisma.js";
import { hashToken } from "../src/lib/tokens.js";
import type { LiveNotification } from "../src/realtime/events.js";
import { SOCKET_PATH, attachRealtime, closeRealtime } from "../src/realtime/realtime.js";
import { type TestUser, addMember, createWorkspace, signUp } from "./helpers.js";
import { useWorkers, waitForJobs } from "./jobs-helpers.js";

useWorkers();

let owner: TestUser;
let member: TestUser;
let workspaceId: string;
let boardId: string;
let columns: { id: string; name: string }[]; // To Do, In Progress, Done

beforeEach(async () => {
  owner = await signUp("Olivia");
  member = await signUp("Maya");
  workspaceId = await createWorkspace(owner, "Acme");
  await addMember(owner, workspaceId, member, "MEMBER");
  const res = await owner.agent.post(`/api/workspaces/${workspaceId}/boards`).send({ name: "Sprint" }).expect(201);
  boardId = res.body.board.id;
  columns = (await owner.agent.get(boardUrl()).expect(200)).body.board.columns;
  await waitForJobs();
  outbox.length = 0;
});

afterAll(async () => {
  await closeRealtime();
});

const boardUrl = () => `/api/workspaces/${workspaceId}/boards/${boardId}`;
const activityUrl = (query = "") => `/api/workspaces/${workspaceId}/activity${query}`;

async function addCard(user: TestUser, title: string, extra: Record<string, unknown> = {}) {
  const res = await user.agent.post(`${boardUrl()}/tasks`).send({ columnId: columns[0]!.id, title, ...extra }).expect(201);
  return res.body.task.id as string;
}

async function addComment(user: TestUser, taskId: string, body = "Looks good") {
  const res = await user.agent.post(`${boardUrl()}/tasks/${taskId}/comments`).send({ body }).expect(201);
  return res.body.comment.id as string;
}

/** The feed as "type: detail" lines, newest first, after the queued jobs have run. */
async function feed(user: TestUser = owner, query = ""): Promise<string[]> {
  await waitForJobs();
  const res = await user.agent.get(activityUrl(query)).expect(200);
  return res.body.activity.map((a: { type: string; actor: { name: string }; payload: Record<string, string> }) => {
    const p = a.payload;
    const detail = {
      "task.created": () => `${p.taskTitle} in ${p.column}`,
      "task.moved": () => `${p.taskTitle} ${p.fromColumn} → ${p.toColumn}`,
      "task.assigned": () => `${p.taskTitle} to ${p.assigneeName}`,
      "task.commented": () => p.taskTitle,
      "task.deleted": () => p.taskTitle,
      "board.created": () => p.boardName,
      "member.joined": () => p.role,
    }[a.type]!();
    return `${a.actor.name} ${a.type}: ${detail}`;
  });
}

describe("activity feed", () => {
  it("records card changes in the background, newest first", async () => {
    const id = await addCard(member, "Write spec");
    await member.agent.post(`${boardUrl()}/tasks/${id}/move`).send({ columnId: columns[1]!.id, afterId: null }).expect(200);
    await member.agent.patch(`${boardUrl()}/tasks/${id}`).send({ assigneeId: owner.user.id }).expect(200);
    await member.agent.delete(`${boardUrl()}/tasks/${id}`).expect(204);

    expect(await feed()).toEqual([
      "Maya task.deleted: Write spec",
      "Maya task.assigned: Write spec to Olivia",
      "Maya task.moved: Write spec To Do → In Progress",
      "Maya task.created: Write spec in To Do",
      "Olivia board.created: Sprint",
      "Maya member.joined: MEMBER",
    ]);
  });

  it("skips reordering inside a column and edits that don't change the assignee", async () => {
    const a = await addCard(owner, "A");
    const b = await addCard(owner, "B");
    await owner.agent.post(`${boardUrl()}/tasks/${b}/move`).send({ columnId: columns[0]!.id, afterId: null }).expect(200);
    await owner.agent.patch(`${boardUrl()}/tasks/${a}`).send({ title: "A2", priority: "HIGH" }).expect(200);

    expect(await feed(owner, `?boardId=${boardId}`)).toEqual([
      "Olivia task.created: B in To Do",
      "Olivia task.created: A in To Do",
      "Olivia board.created: Sprint",
    ]);
  });

  it("records a new comment without its text, and skips edits and deletes", async () => {
    const id = await addCard(owner, "Write spec");
    const commentId = await addComment(member, id, "Secret plan");
    const url = `${boardUrl()}/tasks/${id}/comments/${commentId}`;
    await member.agent.patch(url).send({ body: "New plan" }).expect(200);
    await member.agent.delete(url).expect(204);

    expect(await feed(owner, `?boardId=${boardId}`)).toEqual([
      "Maya task.commented: Write spec",
      "Olivia task.created: Write spec in To Do",
      "Olivia board.created: Sprint",
    ]);
    const entry = await prisma.activity.findFirstOrThrow({ where: { type: "task.commented" } });
    expect(entry.payload).toEqual({ taskId: id, taskTitle: "Write spec" });
  });

  it("is only visible to members of the workspace", async () => {
    const stranger = await signUp("Sam");
    await stranger.agent.get(activityUrl()).expect(404);
    await member.agent.get(activityUrl()).expect(200);
  });

  it("pages through older entries with ?before", async () => {
    await prisma.activity.createMany({
      data: Array.from({ length: 35 }, (_, i) => ({
        type: "board.created",
        payload: { boardName: `B${i}` },
        workspaceId,
        actorId: owner.user.id,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, i)), // B34 is the newest
      })),
    });
    // Drop the entries from beforeEach so only these 35 count.
    await prisma.activity.deleteMany({ where: { workspaceId, createdAt: { gt: new Date(Date.UTC(2026, 0, 2)) } } });

    const first = (await owner.agent.get(activityUrl()).expect(200)).body;
    expect(first.activity).toHaveLength(30);
    expect(first.activity[0].payload.boardName).toBe("B34");
    const second = (await owner.agent.get(activityUrl(`?before=${first.nextBefore}`)).expect(200)).body;
    expect(second.activity.map((a: { payload: { boardName: string } }) => a.payload.boardName)).toEqual([
      "B4",
      "B3",
      "B2",
      "B1",
      "B0",
    ]);
    expect(second.nextBefore).toBeNull();
  });
});

describe("activity jobs", () => {
  const job = (id: string, data: ActivityJob) => ({ id, data, timestamp: Date.now() }) as Job<ActivityJob>;

  it("saves once even if the same job runs twice", async () => {
    const data: ActivityJob = { type: "board.created", workspaceId, actorId: owner.user.id, boardId, boardName: "Sprint" };
    await processActivity(job("rerun-1", data));
    await processActivity(job("rerun-1", data));
    expect(await prisma.activity.count({ where: { id: "job-rerun-1" } })).toBe(1);
  });

  it("saves once when two runs of the same job overlap", async () => {
    // Both pass the "already saved?" check before either has saved; the loser must not fail.
    const data: ActivityJob = { type: "task.assigned", workspaceId, boardId, actorId: owner.user.id, taskId: "t1", taskTitle: "Race", assigneeId: member.user.id };
    await Promise.all([processActivity(job("race-1", data)), processActivity(job("race-1", data))]);
    expect(await prisma.activity.count({ where: { id: "job-race-1" } })).toBe(1);
    expect(await prisma.notification.count({ where: { id: "job-race-1" } })).toBe(1);
  });

  it("does nothing if the workspace was deleted before the job ran", async () => {
    await owner.agent.delete(`/api/workspaces/${workspaceId}`).expect(204);
    const data: ActivityJob = { type: "member.joined", workspaceId, actorId: member.user.id, role: "MEMBER" };
    await expect(processActivity(job("gone-1", data))).resolves.toBeUndefined();
    expect(await prisma.activity.count()).toBe(0);
  });
});

describe("notifications", () => {
  it("assigning someone a card notifies them and emails them", async () => {
    await addCard(owner, "Fix login", { assigneeId: member.user.id });
    await waitForJobs();

    const res = await member.agent.get("/api/notifications").expect(200);
    expect(res.body.unreadCount).toBe(1);
    expect(res.body.notifications[0]).toMatchObject({
      type: "task.assigned",
      readAt: null,
      payload: { taskTitle: "Fix login", actorName: "Olivia", boardName: "Sprint", workspaceName: "Acme", boardId },
    });

    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ to: "maya@test.dev", subject: 'Olivia assigned you "Fix login"' });
    expect(outbox[0]!.text).toContain(`/w/${workspaceId}/b/${boardId}`);

    // Olivia gets nothing about her own action.
    expect((await owner.agent.get("/api/notifications").expect(200)).body.notifications).toEqual([]);
  });

  it("doesn't notify you when you assign yourself", async () => {
    await addCard(member, "Mine", { assigneeId: member.user.id });
    await waitForJobs();
    expect((await member.agent.get("/api/notifications").expect(200)).body.unreadCount).toBe(0);
    expect(outbox).toHaveLength(0);
  });

  it("a comment notifies the card's assignee in the app, without an email", async () => {
    const id = await addCard(member, "Fix login", { assigneeId: member.user.id });
    await addComment(owner, id);
    await waitForJobs();

    const res = await member.agent.get("/api/notifications").expect(200);
    expect(res.body.notifications).toHaveLength(1);
    expect(res.body.notifications[0]).toMatchObject({
      type: "task.commented",
      readAt: null,
      payload: { taskId: id, taskTitle: "Fix login", actorName: "Olivia", boardName: "Sprint", boardId },
    });
    expect(outbox).toHaveLength(0);
  });

  it("a comment notifies nobody if it's on your own card or an unassigned one", async () => {
    await addComment(member, await addCard(member, "Mine", { assigneeId: member.user.id }));
    await addComment(member, await addCard(owner, "Nobody's"));
    await waitForJobs();
    expect(await prisma.notification.count()).toBe(0);
  });

  it("a comment doesn't notify an assignee who was removed from the workspace", async () => {
    const id = await addCard(member, "Left behind", { assigneeId: member.user.id });
    await owner.agent.delete(`/api/workspaces/${workspaceId}/members/${member.user.id}`).expect(204);
    await addComment(owner, id);
    expect(await feed(owner)).toContain("Olivia task.commented: Left behind");
    expect(await prisma.notification.count()).toBe(0);
  });

  it("marks some or all as read, only your own", async () => {
    for (const title of ["One", "Two", "Three"]) await addCard(owner, title, { assigneeId: member.user.id });
    await waitForJobs();
    const list = (await member.agent.get("/api/notifications").expect(200)).body.notifications;

    // Someone else's ids are ignored.
    await owner.agent.post("/api/notifications/read").send({ ids: [list[0].id] }).expect(200);
    const one = await member.agent.post("/api/notifications/read").send({ ids: [list[0].id] }).expect(200);
    expect(one.body.unreadCount).toBe(2);
    const all = await member.agent.post("/api/notifications/read").send({}).expect(200);
    expect(all.body.unreadCount).toBe(0);
  });

  it("arrives live in the assignee's open tabs, sent by the worker", async () => {
    const server = createServer();
    const io = attachRealtime(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    // Answers once the server is subscribed to Redis, so it can't miss the worker's message.
    await io.of("/").adapter.serverCount();
    const socket = connect(`http://localhost:${(server.address() as AddressInfo).port}`, {
      path: SOCKET_PATH,
      addTrailingSlash: false,
      transports: ["websocket"],
      extraHeaders: { cookie: member.cookie },
      reconnection: false,
    });
    try {
      await new Promise<void>((resolve, reject) => {
        socket.once("connect", resolve);
        socket.once("connect_error", reject);
      });
      const arrived = new Promise<LiveNotification>((resolve) => socket.once("notification:new", resolve));
      await addCard(owner, "Live one", { assigneeId: member.user.id });
      const notification = await arrived;
      expect(notification).toMatchObject({ type: "task.assigned", payload: { taskTitle: "Live one" } });
    } finally {
      socket.disconnect();
      await closeRealtime();
    }
  });
});

describe("invite emails", () => {
  it("emails the invite link to the invited address", async () => {
    const res = await owner.agent
      .post(`/api/workspaces/${workspaceId}/invites`)
      .send({ email: "newbie@test.dev", role: "VIEWER" })
      .expect(201);
    await waitForJobs();
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ to: "newbie@test.dev", subject: "Olivia invited you to Acme on SyncSpace" });
    expect(outbox[0]!.text).toContain(res.body.inviteUrl);
  });
});

describe("nightly cleanup", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const ago = (ms: number) => new Date(Date.now() - ms);
  const later = (ms: number) => new Date(Date.now() + ms);

  it("deletes only rows that can't be used any more", async () => {
    const userId = member.user.id;
    const token = (name: string, expiresAt: Date, revokedAt: Date | null = null) =>
      prisma.refreshToken.create({ data: { userId, tokenHash: hashToken(name), expiresAt, revokedAt } });
    await token("expired", ago(1000));
    await token("revoked-but-not-expired", later(DAY), ago(1000)); // kept for reuse detection
    await prisma.passwordReset.create({ data: { userId, tokenHash: hashToken("old-reset"), expiresAt: ago(1000) } });
    const invite = (email: string, expiresAt: Date) =>
      prisma.invite.create({
        data: { email, role: "VIEWER", tokenHash: hashToken(email), expiresAt, workspaceId, invitedById: owner.user.id },
      });
    await invite("long-gone@test.dev", ago(8 * DAY));
    await invite("just-expired@test.dev", ago(DAY)); // kept a week so the page can say "expired"
    const note = (readAt: Date | null) =>
      prisma.notification.create({ data: { type: "task.assigned", payload: {}, userId, readAt, createdAt: ago(60 * DAY) } });
    await note(ago(31 * DAY));
    await note(null); // unread: kept however old

    const before = await prisma.refreshToken.count();
    expect(await runCleanup()).toEqual({ refreshTokens: 1, passwordResets: 1, invites: 1, notifications: 1 });
    expect(await prisma.refreshToken.count()).toBe(before - 1);
    expect(await prisma.invite.findMany({ select: { email: true }, where: { acceptedAt: null } })).toEqual([
      { email: "just-expired@test.dev" },
    ]);
    expect(await prisma.notification.count({ where: { userId } })).toBe(1);
  });

  it("is scheduled once, however many times the worker starts", async () => {
    await scheduleCleanup();
    await scheduleCleanup();
    const schedulers = await getQueues().maintenance.getJobSchedulers();
    expect(schedulers).toHaveLength(1);
    expect(schedulers[0]).toMatchObject({ key: "nightly-cleanup", pattern: CLEANUP_SCHEDULE });
  });
});
