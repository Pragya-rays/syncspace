import { Router } from "express";
import { permissionsFor } from "../../lib/permissions.js";
import { routeParam } from "../../lib/route-param.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { revokeWorkspaceAccess } from "../../realtime/realtime.js";
import { activityRouter } from "../activity/activity.routes.js";
import { boardsRouter } from "../boards/boards.routes.js";
import { workspaceInvitesRouter } from "../invites/invites.routes.js";
import {
  createWorkspaceSchema,
  updateMemberRoleSchema,
  updateWorkspaceSchema,
} from "./workspaces.schemas.js";
import * as workspacesService from "./workspaces.service.js";

export const workspacesRouter = Router();

// Also covers the nested invites and boards routers.
workspacesRouter.use(requireAuth);

// ─── Workspaces ───

workspacesRouter.post("/", async (req, res) => {
  const input = createWorkspaceSchema.parse(req.body);
  const workspace = await workspacesService.createWorkspace(req.userId!, input);
  res.status(201).json({ workspace });
});

// No requirePermission: the query only returns the user's own workspaces.
workspacesRouter.get("/", async (req, res) => {
  const workspaces = await workspacesService.listMyWorkspaces(req.userId!);
  res.json({ workspaces });
});

// Use req.membership.workspaceId, not req.params: it's the id that was actually checked.
workspacesRouter.get("/:workspaceId", requirePermission("workspace:read"), async (req, res) => {
  const workspace = await workspacesService.getWorkspace(req.membership!.workspaceId);
  const { role } = req.membership!;
  res.json({ workspace: { ...workspace, role, permissions: permissionsFor(role) } });
});

workspacesRouter.patch("/:workspaceId", requirePermission("workspace:update"), async (req, res) => {
  const input = updateWorkspaceSchema.parse(req.body);
  const workspace = await workspacesService.updateWorkspace(req.membership!.workspaceId, input);
  res.json({ workspace });
});

workspacesRouter.delete("/:workspaceId", requirePermission("workspace:delete"), async (req, res) => {
  await workspacesService.deleteWorkspace(req.membership!.workspaceId);
  res.status(204).end();
});

// ─── Members ───

workspacesRouter.get(
  "/:workspaceId/members",
  requirePermission("member:read"),
  async (req, res) => {
    const members = await workspacesService.listMembers(req.membership!.workspaceId);
    res.json({ members });
  },
);

workspacesRouter.patch(
  "/:workspaceId/members/:userId",
  requirePermission("member:update-role"),
  async (req, res) => {
    const { role } = updateMemberRoleSchema.parse(req.body);
    const member = await workspacesService.updateMemberRole(
      req.membership!.role,
      req.membership!.workspaceId,
      routeParam(req, "userId"),
      role,
    );
    res.json({ member });
  },
);

workspacesRouter.delete(
  "/:workspaceId/members/:userId",
  requirePermission("member:remove"),
  async (req, res) => {
    const userId = routeParam(req, "userId");
    await workspacesService.removeMember(req.membership!.role, req.membership!.workspaceId, userId);
    res.status(204).end();
    // The response is already sent, so log a failure here instead of throwing.
    revokeWorkspaceAccess(req.membership!.workspaceId, userId).catch((err) => console.error("revoke failed", err));
  },
);

// ─── Nested routers ───
workspacesRouter.use("/:workspaceId/invites", workspaceInvitesRouter);
workspacesRouter.use("/:workspaceId/boards", boardsRouter);
workspacesRouter.use("/:workspaceId/activity", activityRouter);
