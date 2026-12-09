import { HttpError } from "../../lib/http-error.js";
import { POSITION_GAP, placeAfter } from "../../lib/position.js";
import { prisma } from "../../lib/prisma.js";
import { assertBoardInWorkspace } from "../boards/boards.service.js";
import { byPosition, columnSelect } from "../boards/boards.selects.js";
import type { CreateColumnInput, MoveColumnInput, RenameColumnInput } from "./columns.schemas.js";

// The nested where is the tenant check.
async function findColumn(workspaceId: string, boardId: string, columnId: string) {
  const column = await prisma.column.findFirst({
    where: { id: columnId, boardId, board: { workspaceId } },
    select: { id: true },
  });
  if (!column) throw new HttpError(404, "Column not found");
  return column;
}

export async function createColumn(workspaceId: string, boardId: string, input: CreateColumnInput) {
  await assertBoardInWorkspace(workspaceId, boardId);
  const last = await prisma.column.findFirst({
    where: { boardId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  return prisma.column.create({
    data: { name: input.name, boardId, position: (last?.position ?? 0) + POSITION_GAP },
    select: columnSelect,
  });
}

export async function renameColumn(workspaceId: string, boardId: string, columnId: string, input: RenameColumnInput) {
  await findColumn(workspaceId, boardId, columnId);
  return prisma.column.update({ where: { id: columnId }, data: { name: input.name }, select: columnSelect });
}

export async function moveColumn(workspaceId: string, boardId: string, columnId: string, input: MoveColumnInput) {
  await findColumn(workspaceId, boardId, columnId);
  if (input.afterId === columnId) throw new HttpError(400, "A column can't be placed after itself");

  // Transaction so a renumber can't interleave with another move.
  return prisma.$transaction(async (tx) => {
    let renumbered = false;
    const siblings = await tx.column.findMany({
      where: { boardId, id: { not: columnId } },
      select: { id: true, position: true },
      orderBy: byPosition,
    });
    const position = await placeAfter(siblings, input.afterId, async (fresh) => {
      renumbered = true;
      for (const { id, position } of fresh) {
        await tx.column.update({ where: { id }, data: { position } });
      }
    });
    const column = await tx.column.update({ where: { id: columnId }, data: { position }, select: columnSelect });
    return { column, renumbered };
  });
}

// Its cards go too via onDelete: Cascade.
export async function deleteColumn(workspaceId: string, boardId: string, columnId: string) {
  await findColumn(workspaceId, boardId, columnId);
  await prisma.column.delete({ where: { id: columnId } });
}
