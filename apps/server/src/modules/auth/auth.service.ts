// Business logic for authentication. No Express here (no req/res):
// these functions take plain data and return plain data, so they're easy to test.
import { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../lib/http-error.js";
import { prisma } from "../../lib/prisma.js";
import { DUMMY_HASH, hashPassword, verifyPassword } from "../../lib/password.js";
import {
  REFRESH_TOKEN_TTL_MS,
  generateRandomToken,
  hashToken,
  signAccessToken,
} from "../../lib/tokens.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

// The user fields that are safe to send to the browser. passwordHash is NOT here.
// Exported: any module that returns users (e.g. workspace members) uses it too.
export const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  avatarUrl: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export type Session = { accessToken: string; refreshToken: string };

/** Starts a new session: saves a refresh token (hashed) and signs an access token. */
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
    // P2002 = unique constraint violated: this email is already registered.
    // We let the DATABASE enforce uniqueness instead of "check first, then insert",
    // because two requests at the same moment could both pass the check.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new HttpError(409, "An account with this email already exists");
    }
    throw err;
  }

  return { user, ...(await createSession(user.id)) };
}

export async function login(input: LoginInput) {
  // Load the public fields plus the hash (needed to check the password, never sent out).
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { ...publicUserSelect, passwordHash: true },
  });

  // Always run bcrypt, even if the user doesn't exist. Otherwise "unknown email"
  // would answer in 5 ms and "wrong password" in 200 ms, and an attacker could
  // time the responses to learn which emails have accounts.
  const passwordOk = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordOk) {
    // Same message for both cases, for the same reason.
    throw new HttpError(401, "Invalid email or password");
  }

  const session = await createSession(user.id);
  // Copy every field EXCEPT passwordHash into publicUser.
  const { passwordHash: _passwordHash, ...publicUser } = user;
  return { user: publicUser, ...session };
}

/**
 * Trades a valid refresh token for a NEW access token AND a NEW refresh token
 * ("rotation"). The old refresh token stops working immediately.
 */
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

  // Reuse detection: this token was already rotated or logged out, yet someone
  // is using it again. Either an attacker stole it, or the real user did and the
  // attacker already used it. We can't tell who is who, so we end EVERY session
  // of this user; the real user just logs in again.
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

  // Revoke the old token. "where revokedAt: null" makes this safe if two refresh
  // requests race: only one of them can flip it, the other gets count 0.
  const { count } = await prisma.refreshToken.updateMany({
    where: { id: stored.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count === 0) {
    throw new HttpError(401, "Invalid refresh token");
  }

  return createSession(stored.userId);
}

/** Revokes the refresh token of this browser. Other devices stay logged in. */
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
    // Valid token, but the account was deleted since it was issued.
    throw new HttpError(401, "User no longer exists");
  }
  return user;
}
