// Rearranges a board the same way the server will, for optimistic updates.
import type { BoardDetail, Column, Task } from "./types";

/** Insert `item` right after the item with id `afterId` (null = first). */
function insertAfter<T extends { id: string }>(list: T[], item: T, afterId: string | null): T[] {
  const index = afterId === null ? 0 : list.findIndex((x) => x.id === afterId) + 1;
  return [...list.slice(0, index), item, ...list.slice(index)];
}

export type TaskMove = { taskId: string; columnId: string; afterId: string | null };
export type ColumnMove = { columnId: string; afterId: string | null };

export function moveTaskInBoard(board: BoardDetail, { taskId, columnId, afterId }: TaskMove): BoardDetail {
  let moving: Task | undefined;
  const without = board.columns.map((column) => {
    const found = column.tasks.find((t) => t.id === taskId);
    if (!found) return column;
    moving = found;
    return { ...column, tasks: column.tasks.filter((t) => t.id !== taskId) };
  });
  if (!moving) return board;
  const moved = { ...moving, columnId };
  return {
    ...board,
    columns: without.map((column) =>
      column.id === columnId ? { ...column, tasks: insertAfter(column.tasks, moved, afterId) } : column,
    ),
  };
}

export function moveColumnInBoard(board: BoardDetail, { columnId, afterId }: ColumnMove): BoardDetail {
  const moving = board.columns.find((c) => c.id === columnId);
  if (!moving) return board;
  const without = board.columns.filter((c) => c.id !== columnId);
  return { ...board, columns: insertAfter(without, moving, afterId) };
}

export function updateTaskInBoard(board: BoardDetail, taskId: string, patch: Partial<Task>): BoardDetail {
  return {
    ...board,
    columns: board.columns.map((column) => ({
      ...column,
      tasks: column.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    })),
  };
}

export function removeTaskFromBoard(board: BoardDetail, taskId: string): BoardDetail {
  return {
    ...board,
    columns: board.columns.map((column) => ({ ...column, tasks: column.tasks.filter((t) => t.id !== taskId) })),
  };
}

export function addTaskToBoard(board: BoardDetail, task: Task): BoardDetail {
  return {
    ...board,
    columns: board.columns.map((column) =>
      column.id === task.columnId && !column.tasks.some((t) => t.id === task.id)
        ? { ...column, tasks: [...column.tasks, task] }
        : column,
    ),
  };
}

export function addColumnToBoard(board: BoardDetail, column: Column): BoardDetail {
  return board.columns.some((c) => c.id === column.id) ? board : { ...board, columns: [...board.columns, column] };
}

// The server's order: position, then id when two positions are equal.
function byPosition(a: { id: string; position: number }, b: { id: string; position: number }) {
  return a.position - b.position || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** Put a card where the server says it is now (new, edited or moved). */
export function upsertTaskInBoard(board: BoardDetail, task: Task): BoardDetail {
  const without = removeTaskFromBoard(board, task.id);
  return {
    ...without,
    columns: without.columns.map((column) =>
      column.id === task.columnId ? { ...column, tasks: [...column.tasks, task].sort(byPosition) } : column,
    ),
  };
}

/** A new column comes with its cards; for a renamed or moved one only its name and place change. */
export function upsertColumnInBoard(board: BoardDetail, column: Column): BoardDetail {
  const existing = board.columns.find((c) => c.id === column.id);
  const next = existing ? { ...existing, name: column.name, position: column.position } : column;
  return { ...board, columns: [...board.columns.filter((c) => c.id !== column.id), next].sort(byPosition) };
}

export function removeColumnFromBoard(board: BoardDetail, columnId: string): BoardDetail {
  return { ...board, columns: board.columns.filter((c) => c.id !== columnId) };
}
