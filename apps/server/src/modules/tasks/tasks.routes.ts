import { Router } from "express";
import { routeParam } from "../../lib/route-param.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { broadcastToBoard } from "../../realtime/realtime.js";
import { createTaskSchema, moveTaskSchema, updateTaskSchema } from "./tasks.schemas.js";
import * as tasksService from "./tasks.service.js";

export const tasksRouter = Router({ mergeParams: true });

tasksRouter.post("/", requirePermission("task:create"), async (req, res) => {
  const input = createTaskSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const task = await tasksService.createTask(req.membership!.workspaceId, boardId, req.userId!, input);
  res.status(201).json({ task });
  broadcastToBoard(req, "task:created", { boardId, task });
});

tasksRouter.patch("/:taskId", requirePermission("task:update"), async (req, res) => {
  const input = updateTaskSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const task = await tasksService.updateTask(req.membership!.workspaceId, boardId, routeParam(req, "taskId"), input);
  res.json({ task });
  broadcastToBoard(req, "task:updated", { boardId, task });
});

tasksRouter.post("/:taskId/move", requirePermission("task:update"), async (req, res) => {
  const input = moveTaskSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const { task, renumbered } = await tasksService.moveTask(
    req.membership!.workspaceId,
    boardId,
    routeParam(req, "taskId"),
    input,
  );
  res.json({ task });
  broadcastToBoard(req, "task:moved", { boardId, task, renumbered });
});

tasksRouter.delete("/:taskId", requirePermission("task:delete"), async (req, res) => {
  const boardId = routeParam(req, "boardId");
  const taskId = routeParam(req, "taskId");
  await tasksService.deleteTask(req.membership!.workspaceId, boardId, taskId);
  res.status(204).end();
  broadcastToBoard(req, "task:deleted", { boardId, taskId });
});
