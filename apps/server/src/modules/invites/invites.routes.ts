import { Router } from "express";
import { recordActivity } from "../../jobs/queues.js";
import { routeParam } from "../../lib/route-param.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { createInviteSchema } from "./invites.schemas.js";
import * as invitesService from "./invites.service.js";

// ─── Managing a workspace's invites ───
// mergeParams so :workspaceId from the parent router is visible here.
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
// Outside the workspace router: the person accepting isn't a member yet.
export const invitesRouter = Router();

// Public on purpose: the invite page shows this before login.
invitesRouter.get("/:token", async (req, res) => {
  const invite = await invitesService.previewInvite(routeParam(req, "token"));
  res.json({ invite });
});

invitesRouter.post("/:token/accept", requireAuth, async (req, res) => {
  const workspace = await invitesService.acceptInvite(req.userId!, routeParam(req, "token"));
  res.json({ workspace });
  recordActivity({ type: "member.joined", workspaceId: workspace.id, actorId: req.userId!, role: workspace.role });
});
