import type { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../lib/http-error.js";
import { prisma } from "../../lib/prisma.js";
import { boardDetailSelect } from "./boards.selects.js";
import type { CreateBoardInput } from "./boards.schemas.js";

const boardSelect = {
  id: true,
  name: true,
  createdAt: true,
} satisfies Prisma.BoardSelect;

const DEFAULT_COLUMNS = ["To Do", "In Progress", "Done"];

export function listBoards(workspaceId: string) {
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

// workspaceId in the where is the tenant check: without it a member of workspace A
// could read workspace B's board by putting its id in A's URL.
export async function getBoard(workspaceId: string, boardId: string) {
  const board = await prisma.board.findFirst({
    where: { id: boardId, workspaceId },
    select: boardDetailSelect,
  });
  if (!board) throw new HttpError(404, "Board not found");
  return board;
}

export async function assertBoardInWorkspace(workspaceId: string, boardId: string) {
  const board = await prisma.board.findFirst({ where: { id: boardId, workspaceId }, select: { id: true } });
  if (!board) throw new HttpError(404, "Board not found");
}
