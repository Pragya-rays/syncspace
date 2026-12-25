import { Router } from "express";
import { recordActivity } from "../../jobs/queues.js";
import { routeParam } from "../../lib/route-param.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { broadcastToBoard } from "../../realtime/realtime.js";
import { pageQuerySchema } from "../activity/activity.schemas.js";
import { commentSchema } from "./comments.schemas.js";
import * as commentsService from "./comments.service.js";

// Mounted at .../boards/:boardId/tasks/:taskId/comments.
export const commentsRouter = Router({ mergeParams: true });

commentsRouter.get("/", requirePermission("board:read"), async (req, res) => {
  const { before } = pageQuerySchema.parse(req.query);
  res.json(
    await commentsService.listComments(
      req.membership!.workspaceId,
      routeParam(req, "boardId"),
      routeParam(req, "taskId"),
      before,
    ),
  );
});

commentsRouter.post("/", requirePermission("comment:create"), async (req, res) => {
  const input = commentSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const taskId = routeParam(req, "taskId");
  const { comment, task } = await commentsService.createComment(
    req.membership!.workspaceId,
    boardId,
    taskId,
    req.userId!,
    input,
  );
  res.status(201).json({ comment });
  broadcastToBoard(req, "comment:created", { boardId, taskId, comment });
  // Edits and deletes stay out of the feed.
  recordActivity({
    type: "task.commented",
    workspaceId: req.membership!.workspaceId,
    boardId,
    actorId: req.userId!,
    taskId,
    taskTitle: task.title,
    assigneeId: task.assigneeId,
  });
});

// Same permission as adding, so someone demoted to viewer can't change old comments either.
commentsRouter.patch("/:commentId", requirePermission("comment:create"), async (req, res) => {
  const input = commentSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const taskId = routeParam(req, "taskId");
  const comment = await commentsService.updateComment(
    req.membership!.workspaceId,
    boardId,
    taskId,
    routeParam(req, "commentId"),
    req.userId!,
    input,
  );
  res.json({ comment });
  broadcastToBoard(req, "comment:updated", { boardId, taskId, comment });
});

commentsRouter.delete("/:commentId", requirePermission("comment:create"), async (req, res) => {
  const boardId = routeParam(req, "boardId");
  const taskId = routeParam(req, "taskId");
  const commentId = routeParam(req, "commentId");
  await commentsService.deleteComment(req.membership!.workspaceId, boardId, taskId, commentId, req.userId!);
  res.status(204).end();
  broadcastToBoard(req, "comment:deleted", { boardId, taskId, commentId });
});
