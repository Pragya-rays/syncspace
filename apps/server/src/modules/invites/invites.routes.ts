import { Router } from "express";
import { routeParam } from "../../lib/route-param.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { createInviteSchema } from "./invites.schemas.js";
import * as invitesService from "./invites.service.js";

// ─── Managing a workspace's invites ───
// Mounted INSIDE the workspaces router at /:workspaceId/invites, so the full
// paths are /api/workspaces/:workspaceId/invites/...
// mergeParams: true lets this router read :workspaceId, which is defined in
// the PARENT router's path. Without it, req.params.workspaceId is undefined.
export const workspaceInvitesRouter = Router({ mergeParams: true });

workspaceInvitesRouter.post("/", requirePermission("member:invite"), async (req, res) => {
  const input = createInviteSchema.parse(req.body);
  const { workspaceId, role } = req.membership!;
  const result = await invitesService.createInvite(
    { userId: req.userId!, role },
    workspaceId,
    input,
  );
  res.status(201).json(result);
});

workspaceInvitesRouter.get("/", requirePermission("member:invite"), async (req, res) => {
  const invites = await invitesService.listPendingInvites(req.membership!.workspaceId);
  res.json({ invites });
});

workspaceInvitesRouter.delete("/:inviteId", requirePermission("member:invite"), async (req, res) => {
  await invitesService.revokeInvite(req.membership!.workspaceId, routeParam(req, "inviteId"));
  res.status(204).end();
});

// ─── Accepting an invite ───
// Mounted at /api/invites. Not inside a workspace: the person accepting isn't a
// member yet, so requirePermission would (correctly) reject them.
export const invitesRouter = Router();

// Public on purpose: the invite page calls it before the person logs in.
invitesRouter.get("/:token", async (req, res) => {
  const invite = await invitesService.previewInvite(routeParam(req, "token"));
  res.json({ invite });
});

invitesRouter.post("/:token/accept", requireAuth, async (req, res) => {
  const workspace = await invitesService.acceptInvite(req.userId!, routeParam(req, "token"));
  res.json({ workspace });
});
