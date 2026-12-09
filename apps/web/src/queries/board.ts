"use client";

import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import {
  type ColumnMove,
  type TaskMove,
  addColumnToBoard,
  addTaskToBoard,
  moveColumnInBoard,
  moveTaskInBoard,
  removeTaskFromBoard,
  updateTaskInBoard,
} from "@/lib/board-order";
import type { BoardDetail, Column, Priority, Task } from "@/lib/types";
import { queryKeys } from "./keys";

type Ids = { workspaceId: string; boardId: string };

const boardUrl = ({ workspaceId, boardId }: Ids) => `/workspaces/${workspaceId}/boards/${boardId}`;

export function useBoard(ids: Ids) {
  return useQuery({
    queryKey: queryKeys.board(ids.workspaceId, ids.boardId),
    queryFn: async () => (await api.get<{ board: BoardDetail }>(boardUrl(ids))).data.board,
  });
}

// Cancels in-flight refetches first so stale data can't overwrite the optimistic change.
function useOptimisticBoardMutation<Vars, Result>(
  ids: Ids,
  mutationFn: (vars: Vars) => Promise<Result>,
  change: (board: BoardDetail, vars: Vars) => BoardDetail,
) {
  const queryClient = useQueryClient();
  const key = queryKeys.board(ids.workspaceId, ids.boardId);
  return useMutation({
    mutationFn,
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<BoardDetail>(key);
      if (previous) queryClient.setQueryData(key, change(previous, vars));
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

// For creates, which need the server's id before they can go in the cache.
function patchBoard(queryClient: QueryClient, ids: Ids, change: (board: BoardDetail) => BoardDetail) {
  queryClient.setQueryData<BoardDetail>(queryKeys.board(ids.workspaceId, ids.boardId), (board) =>
    board ? change(board) : board,
  );
}

// Cards

export type TaskInput = {
  title: string;
  description: string | null;
  priority: Priority;
  dueDate: string | null; // "2026-12-31"
  assigneeId: string | null;
};

export function useMoveTask(ids: Ids) {
  return useOptimisticBoardMutation(
    ids,
    ({ taskId, ...body }: TaskMove) => api.post(`${boardUrl(ids)}/tasks/${taskId}/move`, body),
    moveTaskInBoard,
  );
}

export function useCreateTask(ids: Ids) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { columnId: string; title: string }) =>
      (await api.post<{ task: Task }>(`${boardUrl(ids)}/tasks`, input)).data.task,
    onSuccess: (task) => patchBoard(queryClient, ids, (board) => addTaskToBoard(board, task)),
  });
}

export function useUpdateTask(ids: Ids) {
  return useOptimisticBoardMutation(
    ids,
    ({ taskId, input }: { taskId: string; input: Partial<TaskInput>; assignee?: Task["assignee"] }) =>
      api.patch(`${boardUrl(ids)}/tasks/${taskId}`, input),
    (board, { taskId, input, assignee }) => {
      // The cache holds an assignee object and a full ISO date, not the form's values.
      const { assigneeId, dueDate, ...rest } = input;
      const patch: Partial<Task> = { ...rest };
      if (dueDate !== undefined) patch.dueDate = dueDate ? `${dueDate}T00:00:00.000Z` : null;
      if (assigneeId !== undefined) patch.assignee = assignee ?? null;
      return updateTaskInBoard(board, taskId, patch);
    },
  );
}

export function useDeleteTask(ids: Ids) {
  return useOptimisticBoardMutation(
    ids,
    (taskId: string) => api.delete(`${boardUrl(ids)}/tasks/${taskId}`),
    removeTaskFromBoard,
  );
}

// Columns

export function useMoveColumn(ids: Ids) {
  return useOptimisticBoardMutation(
    ids,
    ({ columnId, afterId }: ColumnMove) => api.post(`${boardUrl(ids)}/columns/${columnId}/move`, { afterId }),
    moveColumnInBoard,
  );
}

export function useCreateColumn(ids: Ids) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) =>
      (await api.post<{ column: Column }>(`${boardUrl(ids)}/columns`, { name })).data.column,
    onSuccess: (column) => patchBoard(queryClient, ids, (board) => addColumnToBoard(board, column)),
  });
}

export function useRenameColumn(ids: Ids) {
  return useOptimisticBoardMutation(
    ids,
    ({ columnId, name }: { columnId: string; name: string }) =>
      api.patch(`${boardUrl(ids)}/columns/${columnId}`, { name }),
    (board, { columnId, name }) => ({
      ...board,
      columns: board.columns.map((c) => (c.id === columnId ? { ...c, name } : c)),
    }),
  );
}

export function useDeleteColumn(ids: Ids) {
  return useOptimisticBoardMutation(
    ids,
    (columnId: string) => api.delete(`${boardUrl(ids)}/columns/${columnId}`),
    (board, columnId) => ({ ...board, columns: board.columns.filter((c) => c.id !== columnId) }),
  );
}
