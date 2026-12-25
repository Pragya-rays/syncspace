import { type Request, Router } from "express";
import { recordActivity } from "../../jobs/queues.js";
import { routeParam } from "../../lib/route-param.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { broadcastToBoard } from "../../realtime/realtime.js";
import { commentsRouter } from "../comments/comments.routes.js";
import { createTaskSchema, moveTaskSchema, updateTaskSchema } from "./tasks.schemas.js";
import * as tasksService from "./tasks.service.js";

export const tasksRouter = Router({ mergeParams: true });

// Who did it and where, for the activity feed.
const where = (req: Request) => ({
  workspaceId: req.membership!.workspaceId,
  boardId: routeParam(req, "boardId"),
  actorId: req.userId!,
});

tasksRouter.post("/", requirePermission("task:create"), async (req, res) => {
  const input = createTaskSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const task = await tasksService.createTask(req.membership!.workspaceId, boardId, req.userId!, input);
  res.status(201).json({ task });
  broadcastToBoard(req, "task:created", { boardId, task });
  const card = { ...where(req), taskId: task.id, taskTitle: task.title };
  recordActivity({ ...card, type: "task.created", columnId: task.columnId });
  if (task.assignee) recordActivity({ ...card, type: "task.assigned", assigneeId: task.assignee.id });
});

tasksRouter.patch("/:taskId", requirePermission("task:update"), async (req, res) => {
  const input = updateTaskSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const { task, previousAssigneeId } = await tasksService.updateTask(
    req.membership!.workspaceId,
    boardId,
    routeParam(req, "taskId"),
    input,
  );
  res.json({ task });
  broadcastToBoard(req, "task:updated", { boardId, task });
  // Only a new assignee is news; edits to the title or due date stay out of the feed.
  if (task.assignee && task.assignee.id !== previousAssigneeId) {
    recordActivity({ ...where(req), type: "task.assigned", taskId: task.id, taskTitle: task.title, assigneeId: task.assignee.id });
  }
});

tasksRouter.post("/:taskId/move", requirePermission("task:update"), async (req, res) => {
  const input = moveTaskSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const { task, renumbered, fromColumnId } = await tasksService.moveTask(
    req.membership!.workspaceId,
    boardId,
    routeParam(req, "taskId"),
    input,
  );
  res.json({ task });
  broadcastToBoard(req, "task:moved", { boardId, task, renumbered });
  // Reordering inside a column isn't worth a feed entry.
  if (fromColumnId !== task.columnId) {
    recordActivity({
      ...where(req),
      type: "task.moved",
      taskId: task.id,
      taskTitle: task.title,
      fromColumnId,
      toColumnId: task.columnId,
    });
  }
});

tasksRouter.delete("/:taskId", requirePermission("task:delete"), async (req, res) => {
  const boardId = routeParam(req, "boardId");
  const taskId = routeParam(req, "taskId");
  const { title } = await tasksService.deleteTask(req.membership!.workspaceId, boardId, taskId);
  res.status(204).end();
  broadcastToBoard(req, "task:deleted", { boardId, taskId });
  recordActivity({ ...where(req), type: "task.deleted", taskTitle: title });
});

tasksRouter.use("/:taskId/comments", commentsRouter);
