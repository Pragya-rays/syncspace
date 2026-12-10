// Every workspace request asks "what is this user's role here?". The answer rarely changes,
// so keep it in Redis for a minute instead of asking Postgres each time.
import type { Role } from "../generated/prisma/client.js";
import { prisma } from "./prisma.js";
import { redis, redisFailed } from "./redis.js";

const TTL_SECONDS = 60;
const ROLES: readonly string[] = ["OWNER", "ADMIN", "MEMBER", "VIEWER"] satisfies Role[];

export const roleKey = (workspaceId: string, userId: string) => `role:${workspaceId}:${userId}`;

/** The user's role in the workspace, or null if they aren't a member. */
export async function getRole(workspaceId: string, userId: string): Promise<Role | null> {
  const key = roleKey(workspaceId, userId);

  try {
    const cached = await redis.get(key);
    if (cached !== null && ROLES.includes(cached)) return cached as Role;
  } catch (err) {
    redisFailed("role cache read", err); // Postgres still has the answer
  }

  const membership = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
    select: { role: true },
  });
  // "Not a member" isn't cached: joining through an invite then works at once.
  if (!membership) return null;

  try {
    await redis.set(key, membership.role, "EX", TTL_SECONDS);
  } catch (err) {
    redisFailed("role cache write", err);
  }
  return membership.role;
}

/** Call after changing or deleting memberships, so the next request reads Postgres again. */
export async function forgetRoles(workspaceId: string, userIds: string[]) {
  if (userIds.length === 0) return;
  try {
    await redis.del(...userIds.map((id) => roleKey(workspaceId, id)));
  } catch (err) {
    // The old role then lives until its TTL runs out, at most a minute.
    redisFailed("role cache clear", err);
  }
}
