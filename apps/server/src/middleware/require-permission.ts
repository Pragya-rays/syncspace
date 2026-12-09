import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error.js";
import { type Permission, can } from "../lib/permissions.js";
import { prisma } from "../lib/prisma.js";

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

    // Read the role from the DB, not the JWT, so role changes apply immediately.
    const membership = await prisma.membership.findUnique({
      where: { userId_workspaceId: { userId, workspaceId } },
      select: { role: true },
    });

    if (!membership) {
      // 404, not 403, so outsiders can't tell the workspace exists.
      throw new HttpError(404, "Workspace not found");
    }

    if (!can(membership.role, permission)) {
      throw new HttpError(403, "You don't have permission to do this");
    }

    req.membership = { workspaceId, role: membership.role };
    next();
  };
}
