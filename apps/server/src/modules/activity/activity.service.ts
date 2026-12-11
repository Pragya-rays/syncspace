import { prisma } from "../../lib/prisma.js";
import { type ActivityQuery, PAGE_SIZE } from "./activity.schemas.js";

export async function listActivity(workspaceId: string, query: ActivityQuery) {
  const rows = await prisma.activity.findMany({
    // workspaceId keeps it to this workspace even if boardId belongs to another one.
    where: { workspaceId, boardId: query.boardId },
    select: {
      id: true,
      type: true,
      payload: true,
      createdAt: true,
      boardId: true,
      actor: { select: { id: true, name: true } },
    },
    // Newest first; id breaks ties between entries saved in the same millisecond.
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    // Cursor paging: start right after the item with this id.
    ...(query.before ? { cursor: { id: query.before }, skip: 1 } : {}),
    take: PAGE_SIZE + 1, // one extra tells us whether there's another page
  });
  const activity = rows.slice(0, PAGE_SIZE);
  return { activity, nextBefore: rows.length > PAGE_SIZE ? activity.at(-1)!.id : null };
}
