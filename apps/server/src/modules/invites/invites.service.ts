import { Prisma, type Role } from "../../generated/prisma/client.js";
import { env } from "../../config/env.js";
import { queueMail } from "../../jobs/queues.js";
import { HttpError } from "../../lib/http-error.js";
import { outranks } from "../../lib/permissions.js";
import { prisma } from "../../lib/prisma.js";
import { generateRandomToken, hashToken } from "../../lib/tokens.js";
import { workspaceSelect } from "../workspaces/workspaces.service.js";
import type { CreateInviteInput } from "./invites.schemas.js";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Never include tokenHash here.
const inviteSelect = {
  id: true,
  email: true,
  role: true,
  expiresAt: true,
  createdAt: true,
  invitedBy: { select: { id: true, name: true } },
} satisfies Prisma.InviteSelect;

export async function createInvite(
  inviter: { userId: string; role: Role },
  workspaceId: string,
  input: CreateInviteInput,
) {
  // An ADMIN can't invite another ADMIN.
  if (!outranks(inviter.role, input.role)) {
    throw new HttpError(403, "You can only invite people with a role below your own");
  }

  const alreadyMember = await prisma.membership.findFirst({
    where: { workspaceId, user: { email: input.email } },
    select: { id: true },
  });
  if (alreadyMember) {
    throw new HttpError(409, "This person is already a member of the workspace");
  }

  const token = generateRandomToken();

  // Drop older pending invites for this email so only the newest link works.
  const [, invite] = await prisma.$transaction([
    prisma.invite.deleteMany({ where: { workspaceId, email: input.email, acceptedAt: null } }),
    prisma.invite.create({
      data: {
        email: input.email,
        role: input.role,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
        workspaceId,
        invitedById: inviter.userId,
      },
      select: inviteSelect,
    }),
  ]);

  const inviteUrl = `${env.WEB_URL}/invites/${token}`;

  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId }, select: { name: true } });
  // If queueing fails, the invite still exists and the link is in the response to copy, so
  // log it instead of failing the request.
  await queueMail({
    to: invite.email,
    subject: `${invite.invitedBy.name} invited you to ${workspace?.name ?? "a workspace"} on SyncSpace`,
    text:
      `${invite.invitedBy.name} invited you to join ${workspace?.name ?? "their workspace"} on SyncSpace ` +
      `as ${invite.role.toLowerCase()}.

` +
      `Accept the invite (sign up or log in with this email address):
${inviteUrl}

` +
      `The link works for 7 days.`,
  }).catch((err) => console.error("Couldn't queue the invite email:", err instanceof Error ? err.message : err));

  // Safe to return: only the invited email can accept it.
  return { invite, inviteUrl };
}

export function listPendingInvites(workspaceId: string) {
  return prisma.invite.findMany({
    where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } },
    select: inviteSelect,
    orderBy: { createdAt: "desc" },
  });
}

export async function revokeInvite(workspaceId: string, inviteId: string) {
  // workspaceId in the where stops deleting another workspace's invite by id.
  const { count } = await prisma.invite.deleteMany({
    where: { id: inviteId, workspaceId, acceptedAt: null },
  });
  if (count === 0) {
    throw new HttpError(404, "Invite not found");
  }
}

// Public: the invitee may not have an account yet, and the token is the secret.
export async function previewInvite(token: string) {
  const invite = await prisma.invite.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      email: true,
      role: true,
      expiresAt: true,
      acceptedAt: true,
      workspace: { select: { name: true } },
      invitedBy: { select: { name: true } },
    },
  });
  if (!invite) {
    throw new HttpError(404, "Invite not found");
  }

  const status = invite.acceptedAt
    ? "accepted"
    : invite.expiresAt < new Date()
      ? "expired"
      : "pending";

  return {
    email: invite.email,
    role: invite.role,
    expiresAt: invite.expiresAt,
    status,
    workspace: invite.workspace,
    invitedBy: invite.invitedBy,
  };
}

export async function acceptInvite(userId: string, token: string) {
  const invite = await prisma.invite.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      email: true,
      role: true,
      expiresAt: true,
      acceptedAt: true,
      workspace: { select: workspaceSelect },
    },
  });
  if (!invite) {
    throw new HttpError(404, "Invite not found");
  }
  if (invite.acceptedAt) {
    throw new HttpError(410, "This invite has already been used");
  }
  if (invite.expiresAt < new Date()) {
    throw new HttpError(410, "This invite has expired");
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) {
    throw new HttpError(401, "User no longer exists");
  }
  // The token alone isn't enough; you must be logged in as the invited email.
  if (user.email !== invite.email) {
    throw new HttpError(403, "This invite was sent to a different email address");
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Compare-and-set so two racing accepts can't both succeed.
      const { count } = await tx.invite.updateMany({
        where: { id: invite.id, acceptedAt: null },
        data: { acceptedAt: new Date() },
      });
      if (count === 0) {
        throw new HttpError(410, "This invite has already been used");
      }

      await tx.membership.create({
        data: { userId, workspaceId: invite.workspace.id, role: invite.role },
      });
    });
  } catch (err) {
    // P2002: they joined in the meantime.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new HttpError(409, "You are already a member of this workspace");
    }
    throw err;
  }

  return { ...invite.workspace, role: invite.role };
}
