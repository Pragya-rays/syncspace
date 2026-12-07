import { Router } from "express";
import { requirePermission } from "../../middleware/require-permission.js";
import { createBoardSchema } from "./boards.schemas.js";
import * as boardsService from "./boards.service.js";

// Mounted inside the workspaces router at /:workspaceId/boards
// → /api/workspaces/:workspaceId/boards. mergeParams: see invites.routes.ts.
export const boardsRouter = Router({ mergeParams: true });

boardsRouter.get("/", requirePermission("board:read"), async (req, res) => {
  const boards = await boardsService.listBoards(req.membership!.workspaceId);
  res.json({ boards });
});

boardsRouter.post("/", requirePermission("board:create"), async (req, res) => {
  const input = createBoardSchema.parse(req.body);
  const board = await boardsService.createBoard(req.membership!.workspaceId, input);
  res.status(201).json({ board });
});
