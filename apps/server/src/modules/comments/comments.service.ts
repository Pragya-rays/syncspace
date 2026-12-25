import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { PAGE_SIZE } from "../activity/activity.schemas.js";
import { findTask } from "../tasks/tasks.service.js";
import type { CreateCommentInput } from "./comments.schemas.js";

const commentSelect = {
  id: true,
  body: true,
  createdAt: true,
  updatedAt: true,
  // No email here.
  author: { select: { id: true, name: true, avatarUrl: true } },
} satisfies Prisma.CommentSelect;

export async function listComments(workspaceId: string, boardId: string, taskId: string, before?: string) {
  await findTask(workspaceId, boardId, taskId);
  const rows = await prisma.comment.findMany({
    where: { taskId },
    select: commentSelect,
    // Newest first; id breaks ties between comments saved in the same millisecond.
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(before ? { cursor: { id: before }, skip: 1 } : {}),
    take: PAGE_SIZE + 1, // one extra tells us whether there's another page
  });
  const comments = rows.slice(0, PAGE_SIZE);
  return { comments, nextBefore: rows.length > PAGE_SIZE ? comments.at(-1)!.id : null };
}

export async function createComment(
  workspaceId: string,
  boardId: string,
  taskId: string,
  authorId: string,
  input: CreateCommentInput,
) {
  await findTask(workspaceId, boardId, taskId);
  return prisma.comment.create({
    data: { body: input.body, taskId, authorId },
    select: commentSelect,
  });
}
