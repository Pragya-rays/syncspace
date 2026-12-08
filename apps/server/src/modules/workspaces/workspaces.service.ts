// Business logic for workspaces and their members.
// Permission checks ("is this user an ADMIN here?") already happened in the
// requirePermission middleware before any of this runs. What's left here are
// the rules that depend on WHO is being changed (see updateMemberRole).
import crypto from "node:crypto";
import { Prisma, type Role } from "../../generated/prisma/client.js";
import { HttpError } from "../../lib/http-error.js";
import { outranks } from "../../lib/permissions.js";
import { prisma } from "../../lib/prisma.js";
import { publicUserSelect } from "../auth/auth.service.js";
import type {
  AssignableRole,
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
} from "./workspaces.schemas.js";
import { type TemplateKey, WORKSPACE_TEMPLATES } from "./workspaces.templates.js";

export const workspaceSelect = {
  id: true,
  name: true,
  slug: true,
  createdAt: true,
} satisfies Prisma.WorkspaceSelect;

// What the API returns for one member: their public profile plus their role.
const memberSelect = {
  role: true,
  joinedAt: true,
  user: { select: publicUserSelect },
} satisfies Prisma.MembershipSelect;

/**
 * "Acme Team!" → "acme-team-3f9a1c". The random suffix keeps slugs unique
 * even when two workspaces have the same name.
 */
function makeSlug(name: string): string {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD") // "é" → "e" + an accent mark...
      .replace(/[̀-ͯ]/g, "") // ...then drop the accent mark
      .replace(/[^a-z0-9]+/g, "-") // anything else becomes a dash
      .slice(0, 40)
      .replace(/^-+|-+$/g, "") || // no dashes at the ends
    "workspace"; // the name had no usable letters at all (e.g. only emoji)
  return `${base}-${crypto.randomBytes(3).toString("hex")}`;
}

export async function createWorkspace(userId: string, input: CreateWorkspaceInput) {
  // One nested write = one transaction: the workspace and the creator's OWNER
  // membership are saved together, or not at all. A workspace without an owner
  // would be unreachable by anyone.
  const workspace = await prisma.workspace.create({
    data: {
      name: input.name,
      slug: makeSlug(input.name),
      members: { create: { userId, role: "OWNER" } },
      // With a template, the first board (columns and starter cards) is created
      // in the SAME transaction: you never get half a template.
      boards: input.template ? { create: templateBoard(input.template, userId) } : undefined,
    },
    select: workspaceSelect,
  });
  return { ...workspace, role: "OWNER" as Role };
}

/** The nested-create data for a template's board. Positions leave gaps of 1000 (DAY1.md). */
function templateBoard(key: TemplateKey, userId: string) {
  const template = WORKSPACE_TEMPLATES[key];
  return {
    name: template.board,
    columns: {
      create: template.columns.map((column, i) => ({
        name: column.name,
        position: (i + 1) * 1000,
        tasks: {
          create: column.tasks.map((title, j) => ({
            title,
            position: (j + 1) * 1000,
            createdBy: { connect: { id: userId } },
          })),
        },
      })),
    },
  };
}

/** Only the workspaces this user is a member of: the heart of multi-tenancy. */
export async function listMyWorkspaces(userId: string) {
  const memberships = await prisma.membership.findMany({
    where: { userId },
    select: { role: true, workspace: { select: workspaceSelect } },
    orderBy: { joinedAt: "asc" },
  });
  return memberships.map((m) => ({ ...m.workspace, role: m.role }));
}

export async function getWorkspace(workspaceId: string) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: workspaceSelect,
  });
  if (!workspace) {
    throw new HttpError(404, "Workspace not found");
  }
  return workspace;
}

export function updateWorkspace(workspaceId: string, input: UpdateWorkspaceInput) {
  // The slug stays the same on rename, so existing links keep working.
  return prisma.workspace.update({
    where: { id: workspaceId },
    data: { name: input.name },
    select: workspaceSelect,
  });
}

export async function deleteWorkspace(workspaceId: string) {
  // onDelete: Cascade in the schema removes memberships, invites, boards,
  // columns, tasks and comments with it.
  await prisma.workspace.delete({ where: { id: workspaceId } });
}

export async function listMembers(workspaceId: string) {
  return prisma.membership.findMany({
    where: { workspaceId },
    select: memberSelect,
    orderBy: { joinedAt: "asc" },
  });
}

/** Loads the role of `userId` in this workspace, or throws 404. */
async function getMemberRole(workspaceId: string, userId: string): Promise<Role> {
  const membership = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
    select: { role: true },
  });
  if (!membership) {
    throw new HttpError(404, "Member not found");
  }
  return membership.role;
}

/**
 * The "ladder" rule: you can only manage people BELOW you, and only give
 * roles below your own. So an ADMIN can turn a MEMBER into a VIEWER, but
 * can't touch another ADMIN, the OWNER, or themselves, and can't create admins.
 */
export async function updateMemberRole(
  actorRole: Role,
  workspaceId: string,
  targetUserId: string,
  newRole: AssignableRole,
) {
  const targetRole = await getMemberRole(workspaceId, targetUserId);

  if (!outranks(actorRole, targetRole)) {
    throw new HttpError(403, "You can only change the role of members below you");
  }
  if (!outranks(actorRole, newRole)) {
    throw new HttpError(403, "You can only give roles below your own");
  }

  return prisma.membership.update({
    where: { userId_workspaceId: { userId: targetUserId, workspaceId } },
    data: { role: newRole },
    select: memberSelect,
  });
}

/** Same ladder rule. Nobody outranks the OWNER, so the owner can't be removed. */
export async function removeMember(actorRole: Role, workspaceId: string, targetUserId: string) {
  const targetRole = await getMemberRole(workspaceId, targetUserId);

  if (!outranks(actorRole, targetRole)) {
    throw new HttpError(403, "You can only remove members below you");
  }

  await prisma.membership.delete({
    where: { userId_workspaceId: { userId: targetUserId, workspaceId } },
  });
}
