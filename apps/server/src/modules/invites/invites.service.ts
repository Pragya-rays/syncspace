// Invite flow:
//   1. An OWNER/ADMIN creates an invite for an email → we store a HASH of a random
//      token and build a link containing the real token.
//   2. The link reaches the invited person (console log today, real email on Day 8).
//   3. They log in (or register) with THAT email and call POST /api/invites/:token/accept.
import { Prisma, type Role } from "../../generated/prisma/client.js";
import { env } from "../../config/env.js";
import { HttpError } from "../../lib/http-error.js";
import { outranks } from "../../lib/permissions.js";
import { prisma } from "../../lib/prisma.js";
import { generateRandomToken, hashToken } from "../../lib/tokens.js";
import { workspaceSelect } from "../workspaces/workspaces.service.js";
import type { CreateInviteInput } from "./invites.schemas.js";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// What the API shows about an invite. tokenHash is NOT here.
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
  // Same ladder rule as role changes: an ADMIN can't invite another ADMIN.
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

  // Two writes in one transaction: drop any older pending invite for this email
  // (so only the newest link works), then create the new one.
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

  // The link points at the FRONTEND (Day 4 builds the /invites/[token] page).
  const inviteUrl = `${env.WEB_URL}/invites/${token}`;

  // Stand-in for sending an email. On Day 8 this becomes a BullMQ job.
  if (env.NODE_ENV !== "test") {
    console.log(`📧 Invite for ${invite.email} (${invite.role}): ${inviteUrl}`);
  }

  // The inviter also gets the link, like "copy invite link" in Slack or Notion.
  // Safe because only the invited email can accept it (see acceptInvite).
  return { invite, inviteUrl };
}

/** Invites that can still be accepted. */
export function listPendingInvites(workspaceId: string) {
  return prisma.invite.findMany({
    where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } },
    select: inviteSelect,
    orderBy: { createdAt: "desc" },
  });
}

export async function revokeInvite(workspaceId: string, inviteId: string) {
  // workspaceId is part of the WHERE: an admin of workspace A who guesses the id
  // of an invite in workspace B deletes nothing (count 0 → 404).
  const { count } = await prisma.invite.deleteMany({
    where: { id: inviteId, workspaceId, acceptedAt: null },
  });
  if (count === 0) {
    throw new HttpError(404, "Invite not found");
  }
}

/**
 * What the invite page shows BEFORE login: "Alice invited you to Acme Team as a
 * MEMBER". Public, because the person may not have an account yet. Only someone
 * holding the link (a 256-bit secret) can call it, and it reveals nothing beyond
 * what the invite email itself would say.
 */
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
  // 410 Gone: "this existed, but it's not available any more".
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
  // The token alone isn't enough: you must ALSO be logged in as the invited email.
  if (user.email !== invite.email) {
    throw new HttpError(403, "This invite was sent to a different email address");
  }

  try {
    // Interactive transaction: if anything inside throws, BOTH writes are undone.
    await prisma.$transaction(async (tx) => {
      // Compare-and-set (like refresh tokens on Day 2): if two "accept" requests
      // race, only one flips acceptedAt from null; the other gets count 0.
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
    // P2002 on Membership(userId, workspaceId): they joined in the meantime.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new HttpError(409, "You are already a member of this workspace");
    }
    throw err;
  }

  return { ...invite.workspace, role: invite.role };
}
