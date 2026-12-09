import { Router } from "express";
import { routeParam } from "../../lib/route-param.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { broadcastToBoard } from "../../realtime/realtime.js";
import { createColumnSchema, moveColumnSchema, renameColumnSchema } from "./columns.schemas.js";
import * as columnsService from "./columns.service.js";

export const columnsRouter = Router({ mergeParams: true });

columnsRouter.post("/", requirePermission("column:manage"), async (req, res) => {
  const input = createColumnSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const column = await columnsService.createColumn(req.membership!.workspaceId, boardId, input);
  res.status(201).json({ column });
  broadcastToBoard(req, "column:created", { boardId, column });
});

columnsRouter.patch("/:columnId", requirePermission("column:manage"), async (req, res) => {
  const input = renameColumnSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const column = await columnsService.renameColumn(
    req.membership!.workspaceId,
    boardId,
    routeParam(req, "columnId"),
    input,
  );
  res.json({ column });
  broadcastToBoard(req, "column:updated", { boardId, column });
});

// POST because a move is an action (may renumber siblings), not a field update.
columnsRouter.post("/:columnId/move", requirePermission("column:manage"), async (req, res) => {
  const input = moveColumnSchema.parse(req.body);
  const boardId = routeParam(req, "boardId");
  const { column, renumbered } = await columnsService.moveColumn(
    req.membership!.workspaceId,
    boardId,
    routeParam(req, "columnId"),
    input,
  );
  res.json({ column });
  broadcastToBoard(req, "column:moved", { boardId, column, renumbered });
});

columnsRouter.delete("/:columnId", requirePermission("column:manage"), async (req, res) => {
  const boardId = routeParam(req, "boardId");
  const columnId = routeParam(req, "columnId");
  await columnsService.deleteColumn(req.membership!.workspaceId, boardId, columnId);
  res.status(204).end();
  broadcastToBoard(req, "column:deleted", { boardId, columnId });
});
