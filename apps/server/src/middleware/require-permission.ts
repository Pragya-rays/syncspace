import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error.js";
import { type Permission, can } from "../lib/permissions.js";
import { getRole } from "../lib/role-cache.js";

// Must run after requireAuth, on a route with :workspaceId.
export function requirePermission(permission: Permission): RequestHandler {
  return async (req, _res, next) => {
    const userId = req.userId;
    if (!userId) {
      throw new HttpError(401, "Not authenticated");
    }

    const workspaceId = req.params.workspaceId;
    if (typeof workspaceId !== "string") {
      // Our routing bug, not the client's, so a 500.
      throw new Error(`requirePermission("${permission}") used on a route without :workspaceId`);
    }

    // From the DB (through a short Redis cache), not the JWT, so role changes apply at once:
    // changing or removing a member clears their cached role.
    const role = await getRole(workspaceId, userId);

    if (!role) {
      // 404, not 403, so outsiders can't tell the workspace exists.
      throw new HttpError(404, "Workspace not found");
    }

    if (!can(role, permission)) {
      throw new HttpError(403, "You don't have permission to do this");
    }

    req.membership = { workspaceId, role };
    next();
  };
}
