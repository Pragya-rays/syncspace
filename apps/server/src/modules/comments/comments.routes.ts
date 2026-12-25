import { Router } from "express";
import { routeParam } from "../../lib/route-param.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { pageQuerySchema } from "../activity/activity.schemas.js";
import { createCommentSchema } from "./comments.schemas.js";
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
  const input = createCommentSchema.parse(req.body);
  const comment = await commentsService.createComment(
    req.membership!.workspaceId,
    routeParam(req, "boardId"),
    routeParam(req, "taskId"),
    req.userId!,
    input,
  );
  res.status(201).json({ comment });
});
