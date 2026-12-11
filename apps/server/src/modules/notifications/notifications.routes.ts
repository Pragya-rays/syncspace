import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { pageQuerySchema } from "../activity/activity.schemas.js";
import { markReadSchema } from "./notifications.schemas.js";
import * as notificationsService from "./notifications.service.js";

// Your own notifications, from every workspace. Mounted at /api/notifications.
export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get("/", async (req, res) => {
  const { before } = pageQuerySchema.parse(req.query);
  res.json(await notificationsService.listNotifications(req.userId!, before));
});

notificationsRouter.post("/read", async (req, res) => {
  const input = markReadSchema.parse(req.body ?? {});
  res.json(await notificationsService.markRead(req.userId!, input));
});
