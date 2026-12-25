import { HttpError } from "../../lib/http-error.js";
import { POSITION_GAP, placeAfter } from "../../lib/position.js";
import { prisma } from "../../lib/prisma.js";
import { byPosition, taskSelect } from "../boards/boards.selects.js";
import type { CreateTaskInput, MoveTaskInput, UpdateTaskInput } from "./tasks.schemas.js";

// The nested where is the tenant check.
export async function findTask(workspaceId: string, boardId: string, taskId: string) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, column: { boardId, board: { workspaceId } } },
    // The "before" values, so the activity feed can say what changed.
    select: { id: true, title: true, columnId: true, assigneeId: true },
  });
  if (!task) throw new HttpError(404, "Card not found");
  return task;
}

async function findColumn(workspaceId: string, boardId: string, columnId: string) {
  const column = await prisma.column.findFirst({
    where: { id: columnId, boardId, board: { workspaceId } },
    select: { id: true },
  });
  if (!column) throw new HttpError(404, "Column not found");
  return column;
}

// Otherwise any user id could be attached to a card.
async function assertAssignable(workspaceId: string, assigneeId: string | null | undefined) {
  if (!assigneeId) return;
  const membership = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId: assigneeId, workspaceId } },
    select: { userId: true },
  });
  if (!membership) throw new HttpError(400, "The assignee must be a member of this workspace");
}

// undefined means "don't change", so it must pass through as undefined.
function toDueDate(value: string | null | undefined) {
  if (value === undefined || value === null) return value;
  return new Date(`${value}T00:00:00.000Z`);
}

export async function createTask(workspaceId: string, boardId: string, userId: string, input: CreateTaskInput) {
  await findColumn(workspaceId, boardId, input.columnId);
  await assertAssignable(workspaceId, input.assigneeId);

  const last = await prisma.task.findFirst({
    where: { columnId: input.columnId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  return prisma.task.create({
    data: {
      title: input.title,
      description: input.description ?? null,
      priority: input.priority,
      dueDate: toDueDate(input.dueDate),
      assigneeId: input.assigneeId ?? null,
      columnId: input.columnId,
      createdById: userId,
      position: (last?.position ?? 0) + POSITION_GAP,
    },
    select: taskSelect,
  });
}

export async function updateTask(workspaceId: string, boardId: string, taskId: string, input: UpdateTaskInput) {
  const before = await findTask(workspaceId, boardId, taskId);
  await assertAssignable(workspaceId, input.assigneeId);

  const task = await prisma.task.update({
    where: { id: taskId },
    data: {
      title: input.title,
      description: input.description,
      priority: input.priority,
      dueDate: toDueDate(input.dueDate),
      assigneeId: input.assigneeId,
    },
    select: taskSelect,
  });
  return { task, previousAssigneeId: before.assigneeId };
}

export async function moveTask(workspaceId: string, boardId: string, taskId: string, input: MoveTaskInput) {
  const before = await findTask(workspaceId, boardId, taskId);
  await findColumn(workspaceId, boardId, input.columnId);
  if (input.afterId === taskId) throw new HttpError(400, "A card can't be placed after itself");

  return prisma.$transaction(async (tx) => {
    let renumbered = false;
    const siblings = await tx.task.findMany({
      where: { columnId: input.columnId, id: { not: taskId } },
      select: { id: true, position: true },
      orderBy: byPosition,
    });
    const position = await placeAfter(siblings, input.afterId, async (fresh) => {
      renumbered = true;
      for (const { id, position } of fresh) {
        await tx.task.update({ where: { id }, data: { position } });
      }
    });
    const task = await tx.task.update({
      where: { id: taskId },
      data: { columnId: input.columnId, position },
      select: taskSelect,
    });
    return { task, renumbered, fromColumnId: before.columnId };
  });
}

export async function deleteTask(workspaceId: string, boardId: string, taskId: string) {
  const task = await findTask(workspaceId, boardId, taskId);
  await prisma.task.delete({ where: { id: taskId } });
  return { title: task.title };
}
