import { Router } from "express";
import { recordActivity } from "../../jobs/queues.js";
import { routeParam } from "../../lib/route-param.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { columnsRouter } from "../columns/columns.routes.js";
import { tasksRouter } from "../tasks/tasks.routes.js";
import { createBoardSchema } from "./boards.schemas.js";
import * as boardsService from "./boards.service.js";

export const boardsRouter = Router({ mergeParams: true });

boardsRouter.get("/", requirePermission("board:read"), async (req, res) => {
  const boards = await boardsService.listBoards(req.membership!.workspaceId);
  res.json({ boards });
});

boardsRouter.post("/", requirePermission("board:create"), async (req, res) => {
  const input = createBoardSchema.parse(req.body);
  const board = await boardsService.createBoard(req.membership!.workspaceId, input);
  res.status(201).json({ board });
  recordActivity({
    type: "board.created",
    workspaceId: req.membership!.workspaceId,
    actorId: req.userId!,
    boardId: board.id,
    boardName: board.name,
  });
});

boardsRouter.get("/:boardId", requirePermission("board:read"), async (req, res) => {
  const board = await boardsService.getBoard(req.membership!.workspaceId, routeParam(req, "boardId"));
  res.json({ board });
});

boardsRouter.use("/:boardId/columns", columnsRouter);
boardsRouter.use("/:boardId/tasks", tasksRouter);
