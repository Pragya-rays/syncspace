import { Router } from "express";
import { requirePermission } from "../../middleware/require-permission.js";
import { activityQuerySchema } from "./activity.schemas.js";
import * as activityService from "./activity.service.js";

// Mounted at /api/workspaces/:workspaceId/activity.
export const activityRouter = Router({ mergeParams: true });

activityRouter.get("/", requirePermission("workspace:read"), async (req, res) => {
  const query = activityQuerySchema.parse(req.query);
  res.json(await activityService.listActivity(req.membership!.workspaceId, query));
});
