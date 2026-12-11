// The nightly tidy-up. Rows that can never be used again pile up otherwise.
import { prisma } from "../lib/prisma.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function runCleanup(now = new Date()) {
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);

  const [refreshTokens, passwordResets, invites, notifications] = await prisma.$transaction([
    // Expired sessions are refused anyway. Revoked ones that haven't expired yet stay: reuse
    // detection (Day 2) needs them to spot a stolen token being replayed.
    prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: now } } }),
    // Reset links work for an hour; once expired, used or not, they're dead.
    prisma.passwordReset.deleteMany({ where: { expiresAt: { lt: now } } }),
    // Unaccepted invites: kept a week past expiry so the invite page can still say "expired"
    // instead of "not found" to someone opening an old email.
    prisma.invite.deleteMany({ where: { acceptedAt: null, expiresAt: { lt: daysAgo(7) } } }),
    // Notifications you've read, after a month.
    prisma.notification.deleteMany({ where: { readAt: { lt: daysAgo(30) } } }),
  ]);

  return {
    refreshTokens: refreshTokens.count,
    passwordResets: passwordResets.count,
    invites: invites.count,
    notifications: notifications.count,
  };
}
