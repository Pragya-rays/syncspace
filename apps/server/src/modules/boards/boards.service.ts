// Boards: just list + create for now (Day 3 needs something for RBAC to protect).
// Day 5 adds columns, tasks and drag-and-drop.
import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import type { CreateBoardInput } from "./boards.schemas.js";

const boardSelect = {
  id: true,
  name: true,
  createdAt: true,
} satisfies Prisma.BoardSelect;

// Every new board starts with these columns. Positions leave big gaps
// (fractional indexing, see DAY1.md) so cards can be placed in between later.
const DEFAULT_COLUMNS = ["To Do", "In Progress", "Done"];

export function listBoards(workspaceId: string) {
  // Filtering by workspaceId is what keeps tenants apart: never list "all boards".
  return prisma.board.findMany({
    where: { workspaceId },
    select: boardSelect,
    orderBy: { createdAt: "asc" },
  });
}

export function createBoard(workspaceId: string, input: CreateBoardInput) {
  return prisma.board.create({
    data: {
      name: input.name,
      workspaceId,
      columns: {
        create: DEFAULT_COLUMNS.map((name, i) => ({ name, position: (i + 1) * 1000 })),
      },
    },
    select: boardSelect,
  });
}
