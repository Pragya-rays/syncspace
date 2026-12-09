import type { Prisma } from "../../generated/prisma/client.js";

export const taskSelect = {
  id: true,
  title: true,
  description: true,
  priority: true,
  dueDate: true,
  position: true,
  columnId: true,
  // No email here.
  assignee: { select: { id: true, name: true, avatarUrl: true } },
} satisfies Prisma.TaskSelect;

// Tie-break on id so every client agrees on order when positions collide.
const byPosition = [{ position: "asc" }, { id: "asc" }] satisfies Prisma.TaskOrderByWithRelationInput[];

export const columnSelect = {
  id: true,
  name: true,
  position: true,
  tasks: { select: taskSelect, orderBy: byPosition },
} satisfies Prisma.ColumnSelect;

export const boardDetailSelect = {
  id: true,
  name: true,
  createdAt: true,
  columns: { select: columnSelect, orderBy: byPosition },
} satisfies Prisma.BoardSelect;

export { byPosition };
