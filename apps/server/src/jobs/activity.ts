// Turns "something happened" into a row in the activity feed and, for assignments and
// comments, a notification and a live message to the card's assignee. Assignments are also emailed.
import type { Job } from "bullmq";
import { env } from "../config/env.js";
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import type { LiveNotification } from "../realtime/events.js";
import { sendToUser } from "../realtime/emitter.js";
import { queueMail } from "./queues.js";

// What the API puts on the queue: ids and the few facts that could be gone by the time the
// job runs (a deleted card's title). The worker looks up the rest.
type Base = { workspaceId: string; actorId: string };
type OnTask = Base & { boardId: string; taskId: string; taskTitle: string };

export type ActivityJob =
  | (OnTask & { type: "task.created"; columnId: string })
  | (OnTask & { type: "task.moved"; fromColumnId: string; toColumnId: string })
  | (OnTask & { type: "task.assigned"; assigneeId: string })
  // assigneeId: who had the card when the comment was added, if anyone.
  | (OnTask & { type: "task.commented"; assigneeId: string | null })
  | (Base & { type: "task.deleted"; boardId: string; taskTitle: string })
  | (Base & { type: "board.created"; boardId: string; boardName: string })
  | (Base & { type: "member.joined"; role: string });

async function columnName(id: string) {
  const column = await prisma.column.findUnique({ where: { id }, select: { name: true } });
  return column?.name ?? "a deleted column";
}

/** What the feed shows for each kind of event. Names are stored, so the feed survives deletes. */
async function payloadFor(job: ActivityJob): Promise<Prisma.InputJsonObject> {
  switch (job.type) {
    case "task.created":
      return { taskId: job.taskId, taskTitle: job.taskTitle, column: await columnName(job.columnId) };
    case "task.moved":
      return {
        taskId: job.taskId,
        taskTitle: job.taskTitle,
        fromColumn: await columnName(job.fromColumnId),
        toColumn: await columnName(job.toColumnId),
      };
    case "task.assigned": {
      const assignee = await prisma.user.findUnique({ where: { id: job.assigneeId }, select: { name: true } });
      return { taskId: job.taskId, taskTitle: job.taskTitle, assigneeId: job.assigneeId, assigneeName: assignee?.name ?? "someone" };
    }
    // Not the comment's text: it would stay in the feed after the comment is deleted.
    case "task.commented":
      return { taskId: job.taskId, taskTitle: job.taskTitle };
    case "task.deleted":
      return { taskTitle: job.taskTitle };
    case "board.created":
      return { boardName: job.boardName };
    case "member.joined":
      return { role: job.role };
  }
}

export async function processActivity(job: Job<ActivityJob>) {
  const data = job.data;
  // BullMQ runs a job *at least* once: if the worker dies halfway, the job runs again. Ids
  // made from the job id let a rerun see what the first run already saved, so nothing doubles.
  const activityId = `job-${job.id}`;
  if (await prisma.activity.findUnique({ where: { id: activityId }, select: { id: true } })) return;

  const payload = await payloadFor(data);
  const notify = await toNotify(data);
  const notifyPayload = notify ? await notificationPayload(notify) : null;

  try {
    const notification = await prisma.$transaction(async (tx) => {
      await tx.activity.create({
        data: {
          id: activityId,
          type: data.type,
          payload,
          workspaceId: data.workspaceId,
          boardId: "boardId" in data ? data.boardId : null,
          actorId: data.actorId,
          // When it happened (the job was queued), not when the worker got to it: jobs run
          // several at a time, so finishing order isn't the order things happened in.
          createdAt: new Date(job.timestamp),
        },
      });
      if (!notify || !notifyPayload) return null;
      return tx.notification.create({
        data: {
          id: activityId,
          type: data.type,
          userId: notify.assigneeId,
          payload: notifyPayload,
          createdAt: new Date(job.timestamp),
        },
      });
    });
    if (notification) await deliverNotification(notify!, notification);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      // P2002: another run of this same job saved it first (the check above can't see a run
      // that's still in progress). Already done.
      if (err.code === "P2002") return;
      // P2003: the workspace, board or person was deleted before the job ran. Nothing to record.
      if (err.code === "P2003") return;
    }
    throw err; // anything else: let BullMQ retry
  }
}

type Notifying = Extract<ActivityJob, { type: "task.assigned" | "task.commented" }> & { assigneeId: string };

/** The job, if its assignee should hear about it. */
async function toNotify(job: ActivityJob): Promise<Notifying | null> {
  if (job.type !== "task.assigned" && job.type !== "task.commented") return null;
  const { assigneeId } = job;
  // What you do yourself isn't news to you.
  if (!assigneeId || assigneeId === job.actorId) return null;
  if (job.type === "task.commented") {
    // Cards stay assigned to people who were removed from the workspace; don't tell them.
    const membership = await prisma.membership.findUnique({
      where: { userId_workspaceId: { userId: assigneeId, workspaceId: job.workspaceId } },
      select: { id: true },
    });
    if (!membership) return null;
  }
  return { ...job, assigneeId };
}

async function notificationPayload(job: Notifying): Promise<Prisma.InputJsonObject> {
  const [actor, board] = await Promise.all([
    prisma.user.findUnique({ where: { id: job.actorId }, select: { name: true } }),
    prisma.board.findUnique({ where: { id: job.boardId }, select: { name: true, workspace: { select: { name: true } } } }),
  ]);
  return {
    taskId: job.taskId,
    taskTitle: job.taskTitle,
    boardId: job.boardId,
    boardName: board?.name ?? "a board",
    workspaceId: job.workspaceId,
    workspaceName: board?.workspace.name ?? "a workspace",
    actorName: actor?.name ?? "Someone",
  };
}

async function deliverNotification(
  job: Notifying,
  notification: { id: string; type: string; payload: Prisma.JsonValue; readAt: Date | null; createdAt: Date },
) {
  const live: LiveNotification = {
    ...notification,
    readAt: notification.readAt?.toISOString() ?? null,
    createdAt: notification.createdAt.toISOString(),
  };
  sendToUser(job.assigneeId, live);

  // A busy card would fill the inbox, so comments only show in the app.
  if (job.type === "task.commented") return;

  const assignee = await prisma.user.findUnique({ where: { id: job.assigneeId }, select: { email: true } });
  if (!assignee) return;
  const p = notification.payload as Record<string, string>;
  await queueMail({
    to: assignee.email,
    subject: `${p.actorName} assigned you "${job.taskTitle}"`,
    text:
      `${p.actorName} assigned you a card on ${p.boardName} (${p.workspaceName}):\n\n` +
      `  ${job.taskTitle}\n\n` +
      `Open the board: ${env.WEB_URL}/w/${job.workspaceId}/b/${job.boardId}\n`,
  });
}
