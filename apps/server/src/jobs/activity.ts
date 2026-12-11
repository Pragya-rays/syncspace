// Turns "something happened" into a row in the activity feed and, for assignments, a
// notification, an email and a live message to the person assigned.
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
  // Assigning yourself isn't news to you.
  const notify = data.type === "task.assigned" && data.assigneeId !== data.actorId ? data : null;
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

type Assigned = Extract<ActivityJob, { type: "task.assigned" }>;

async function notificationPayload(job: Assigned): Promise<Prisma.InputJsonObject> {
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
  job: Assigned,
  notification: { id: string; type: string; payload: Prisma.JsonValue; readAt: Date | null; createdAt: Date },
) {
  const live: LiveNotification = {
    ...notification,
    readAt: notification.readAt?.toISOString() ?? null,
    createdAt: notification.createdAt.toISOString(),
  };
  sendToUser(job.assigneeId, live);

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
