import { env } from "../../config/env.js";
import { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../lib/http-error.js";
import { queueMail } from "../../jobs/queues.js";
import { prisma } from "../../lib/prisma.js";
import { DUMMY_HASH, hashPassword, verifyPassword } from "../../lib/password.js";
import {
  PASSWORD_RESET_TTL_MS,
  REFRESH_TOKEN_TTL_MS,
  generateRandomToken,
  hashToken,
  signAccessToken,
} from "../../lib/tokens.js";
import type { LoginInput, RegisterInput, ResetPasswordInput } from "./auth.schemas.js";

// Never include passwordHash here.
export const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  avatarUrl: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export type Session = { accessToken: string; refreshToken: string };

async function createSession(userId: string): Promise<Session> {
  const refreshToken = generateRandomToken();
  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    },
  });
  return { accessToken: signAccessToken(userId), refreshToken };
}

export async function register(input: RegisterInput) {
  const passwordHash = await hashPassword(input.password);

  let user: PublicUser;
  try {
    user = await prisma.user.create({
      data: { name: input.name, email: input.email, passwordHash },
      select: publicUserSelect,
    });
  } catch (err) {
    // Rely on the unique index rather than check-then-insert, which can race.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new HttpError(409, "An account with this email already exists");
    }
    throw err;
  }

  return { user, ...(await createSession(user.id)) };
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { ...publicUserSelect, passwordHash: true },
  });

  // Hash even for unknown emails so response time doesn't reveal which accounts exist.
  const passwordOk = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordOk) {
    throw new HttpError(401, "Invalid email or password");
  }

  const session = await createSession(user.id);
  const { passwordHash: _passwordHash, ...publicUser } = user;
  return { user: publicUser, ...session };
}

// Rotation: the old refresh token is revoked and a new pair is issued.
export async function refresh(presentedToken: string | undefined): Promise<Session> {
  if (!presentedToken) {
    throw new HttpError(401, "No refresh token");
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(presentedToken) },
  });
  if (!stored) {
    throw new HttpError(401, "Invalid refresh token");
  }

  // A revoked token being reused means it may be stolen, so end every session for the user.
  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new HttpError(401, "Refresh token reuse detected, all sessions were signed out");
  }

  if (stored.expiresAt < new Date()) {
    throw new HttpError(401, "Refresh token expired");
  }

  // revokedAt: null in the where means only one of two racing refreshes wins.
  const { count } = await prisma.refreshToken.updateMany({
    where: { id: stored.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count === 0) {
    throw new HttpError(401, "Invalid refresh token");
  }

  return createSession(stored.userId);
}

// Only this browser's token; other devices stay logged in.
export async function logout(presentedToken: string | undefined) {
  if (!presentedToken) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(presentedToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getMe(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) {
    // Account deleted after the token was issued.
    throw new HttpError(401, "User no longer exists");
  }
  return user;
}

// Same result whether or not the account exists, so this can't be used to find accounts.
export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return;

  const token = generateRandomToken();
  // Only the newest link works.
  await prisma.$transaction([
    prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    }),
  ]);

  await queueMail({
    to: email,
    subject: "Reset your SyncSpace password",
    text:
      `Open this link to choose a new password. It works once, for the next hour:

` +
      `${env.WEB_URL}/reset-password/${token}

` +
      `If you didn't ask for this, you can ignore this email.`,
  });
}

export async function resetPassword(input: ResetPasswordInput) {
  const passwordHash = await hashPassword(input.password);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const reset = await tx.passwordReset.findUnique({ where: { tokenHash: hashToken(input.token) } });
    // usedAt: null in the where means a link opened twice at once still only works once.
    const claimed = reset
      ? await tx.passwordReset.updateMany({
          where: { id: reset.id, usedAt: null, expiresAt: { gt: now } },
          data: { usedAt: now },
        })
      : { count: 0 };
    if (!reset || claimed.count === 0) {
      throw new HttpError(400, "This reset link has expired or was already used. Ask for a new one.");
    }

    await tx.user.update({ where: { id: reset.userId }, data: { passwordHash } });
    // Whoever knew the old password is signed out everywhere.
    await tx.refreshToken.updateMany({
      where: { userId: reset.userId, revokedAt: null },
      data: { revokedAt: now },
    });
  });
}
