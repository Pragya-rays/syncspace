// Mounted at /api/workspaces in app.ts.
// Every route needs a logged-in user (requireAuth below). Routes about ONE
// workspace also say which permission they need: requirePermission("...")
// checks the user's role in the workspace named by :workspaceId.
import { Router } from "express";
import { permissionsFor } from "../../lib/permissions.js";
import { routeParam } from "../../lib/route-param.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import { boardsRouter } from "../boards/boards.routes.js";
import { workspaceInvitesRouter } from "../invites/invites.routes.js";
import {
  createWorkspaceSchema,
  updateMemberRoleSchema,
  updateWorkspaceSchema,
} from "./workspaces.schemas.js";
import * as workspacesService from "./workspaces.service.js";

export const workspacesRouter = Router();

// router.use(middleware) runs it before EVERY route of this router,
// including the nested invites and boards routers below.
workspacesRouter.use(requireAuth);

// ─── Workspaces ───

// Any logged-in user can create a workspace; they become its OWNER.
workspacesRouter.post("/", async (req, res) => {
  const input = createWorkspaceSchema.parse(req.body);
  const workspace = await workspacesService.createWorkspace(req.userId!, input);
  res.status(201).json({ workspace });
});

// No :workspaceId here, so no requirePermission: the query itself only
// returns workspaces the user belongs to.
workspacesRouter.get("/", async (req, res) => {
  const workspaces = await workspacesService.listMyWorkspaces(req.userId!);
  res.json({ workspaces });
});

// From here on, read the workspace id from req.membership (set by requirePermission)
// rather than req.params: it's the id that was actually checked.
workspacesRouter.get("/:workspaceId", requirePermission("workspace:read"), async (req, res) => {
  const workspace = await workspacesService.getWorkspace(req.membership!.workspaceId);
  // Include the caller's role and permissions: the frontend uses them to show or
  // hide buttons. The list comes from the same map requirePermission checks.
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
    await workspacesService.removeMember(
      req.membership!.role,
      req.membership!.workspaceId,
      routeParam(req, "userId"),
    );
    res.status(204).end();
  },
);

// ─── Nested routers ───
// /api/workspaces/:workspaceId/invites/... and /api/workspaces/:workspaceId/boards/...
workspacesRouter.use("/:workspaceId/invites", workspaceInvitesRouter);
workspacesRouter.use("/:workspaceId/boards", boardsRouter);
