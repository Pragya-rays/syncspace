import { prisma } from "../../lib/prisma.js";
import { PAGE_SIZE } from "../activity/activity.schemas.js";
import type { MarkReadInput } from "./notifications.schemas.js";

const unreadCount = (userId: string) => prisma.notification.count({ where: { userId, readAt: null } });

export async function listNotifications(userId: string, before?: string) {
  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      select: { id: true, type: true, payload: true, readAt: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(before ? { cursor: { id: before }, skip: 1 } : {}),
      take: PAGE_SIZE + 1,
    }),
    unreadCount(userId),
  ]);
  const notifications = rows.slice(0, PAGE_SIZE);
  return {
    notifications,
    unreadCount: unread,
    nextBefore: rows.length > PAGE_SIZE ? notifications.at(-1)!.id : null,
  };
}

export async function markRead(userId: string, input: MarkReadInput) {
  // userId in the where: you can only mark your own. Unknown ids are simply skipped.
  await prisma.notification.updateMany({
    where: { userId, readAt: null, ...(input.ids ? { id: { in: input.ids } } : {}) },
    data: { readAt: new Date() },
  });
  return { unreadCount: await unreadCount(userId) };
}
