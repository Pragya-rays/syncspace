import type { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../lib/http-error.js";
import { prisma } from "../../lib/prisma.js";
import { PAGE_SIZE } from "../activity/activity.schemas.js";
import { findTask } from "../tasks/tasks.service.js";
import type { CommentInput } from "./comments.schemas.js";

export const commentSelect = {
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
  input: CommentInput,
) {
  const task = await findTask(workspaceId, boardId, taskId);
  const comment = await prisma.comment.create({
    data: { body: input.body, taskId, authorId },
    select: commentSelect,
  });
  return { comment, task };
}

// The nested where is the tenant check. Whoever can see the card can see the comment,
// so someone else's comment is a 403, not a 404.
async function assertOwnComment(
  workspaceId: string,
  boardId: string,
  taskId: string,
  commentId: string,
  userId: string,
) {
  const comment = await prisma.comment.findFirst({
    where: { id: commentId, taskId, task: { column: { boardId, board: { workspaceId } } } },
    select: { authorId: true },
  });
  if (!comment) throw new HttpError(404, "Comment not found");
  if (comment.authorId !== userId) throw new HttpError(403, "You can only change your own comments");
}

export async function updateComment(
  workspaceId: string,
  boardId: string,
  taskId: string,
  commentId: string,
  userId: string,
  input: CommentInput,
) {
  await assertOwnComment(workspaceId, boardId, taskId, commentId, userId);
  return prisma.comment.update({
    where: { id: commentId },
    data: { body: input.body },
    select: commentSelect,
  });
}

export async function deleteComment(
  workspaceId: string,
  boardId: string,
  taskId: string,
  commentId: string,
  userId: string,
) {
  await assertOwnComment(workspaceId, boardId, taskId, commentId, userId);
  await prisma.comment.delete({ where: { id: commentId } });
}
