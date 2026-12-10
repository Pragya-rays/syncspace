// Role checks happen in requirePermission; only target-dependent rules live here.
import crypto from "node:crypto";
import { Prisma, type Role } from "../../generated/prisma/client.js";
import { HttpError } from "../../lib/http-error.js";
import { outranks } from "../../lib/permissions.js";
import { prisma } from "../../lib/prisma.js";
import { forgetRoles } from "../../lib/role-cache.js";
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

const memberSelect = {
  role: true,
  joinedAt: true,
  user: { select: publicUserSelect },
} satisfies Prisma.MembershipSelect;

// "Acme Team!" -> "acme-team-3f9a1c"; the suffix keeps same-named workspaces unique.
function makeSlug(name: string): string {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD") // split accents off so they can be stripped
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 40)
      .replace(/^-+|-+$/g, "") ||
    "workspace"; // e.g. a name that was only emoji
  return `${base}-${crypto.randomBytes(3).toString("hex")}`;
}

export async function createWorkspace(userId: string, input: CreateWorkspaceInput) {
  // Nested write so the workspace never exists without its owner (or half a template).
  const workspace = await prisma.workspace.create({
    data: {
      name: input.name,
      slug: makeSlug(input.name),
      members: { create: { userId, role: "OWNER" } },
      boards: input.template ? { create: templateBoard(input.template, userId) } : undefined,
    },
    select: workspaceSelect,
  });
  return { ...workspace, role: "OWNER" as Role };
}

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
  // Keep the slug on rename so existing links still work.
  return prisma.workspace.update({
    where: { id: workspaceId },
    data: { name: input.name },
    select: workspaceSelect,
  });
}

export async function deleteWorkspace(workspaceId: string) {
  const members = await prisma.membership.findMany({ where: { workspaceId }, select: { userId: true } });
  // Everything under the workspace goes via onDelete: Cascade.
  await prisma.workspace.delete({ where: { id: workspaceId } });
  await forgetRoles(workspaceId, members.map((m) => m.userId));
}

export async function listMembers(workspaceId: string) {
  return prisma.membership.findMany({
    where: { workspaceId },
    select: memberSelect,
    orderBy: { joinedAt: "asc" },
  });
}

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

// You can only manage people below you and only hand out roles below your own.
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

  const member = await prisma.membership.update({
    where: { userId_workspaceId: { userId: targetUserId, workspaceId } },
    data: { role: newRole },
    select: memberSelect,
  });
  await forgetRoles(workspaceId, [targetUserId]);
  return member;
}

// Nobody outranks the OWNER, so the owner can't be removed.
export async function removeMember(actorRole: Role, workspaceId: string, targetUserId: string) {
  const targetRole = await getMemberRole(workspaceId, targetUserId);

  if (!outranks(actorRole, targetRole)) {
    throw new HttpError(403, "You can only remove members below you");
  }

  await prisma.membership.delete({
    where: { userId_workspaceId: { userId: targetUserId, workspaceId } },
  });
  await forgetRoles(workspaceId, [targetUserId]);
}
