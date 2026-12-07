import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error.js";
import { type Permission, can } from "../lib/permissions.js";
import { prisma } from "../lib/prisma.js";

// A middleware FACTORY: you call it with a permission name and it returns the
// middleware for that permission.
//   router.post("/:workspaceId/invites", requirePermission("member:invite"), handler)
//
// Must run after requireAuth, on a route whose URL contains :workspaceId.
// It answers two questions with one query:
//   1. Is the user a member of this workspace at all?  no → 404
//   2. Does their role have this permission?           no → 403
export function requirePermission(permission: Permission): RequestHandler {
  return async (req, _res, next) => {
    const userId = req.userId;
    if (!userId) {
      throw new HttpError(401, "Not authenticated");
    }

    const workspaceId = req.params.workspaceId;
    if (typeof workspaceId !== "string") {
      // A bug in OUR route setup, not the client's fault → 500.
      throw new Error(`requirePermission("${permission}") used on a route without :workspaceId`);
    }

    // The role comes from the DATABASE, never from the request body or the JWT:
    // the client can't claim to be an admin, and a role change applies at once.
    const membership = await prisma.membership.findUnique({
      where: { userId_workspaceId: { userId, workspaceId } },
      select: { role: true },
    });

    if (!membership) {
      // 404, not 403: outsiders can't even tell whether this workspace exists.
      throw new HttpError(404, "Workspace not found");
    }

    if (!can(membership.role, permission)) {
      throw new HttpError(403, "You don't have permission to do this");
    }

    // Hand the membership to the route so it doesn't query it again.
    req.membership = { workspaceId, role: membership.role };
    next();
  };
}
