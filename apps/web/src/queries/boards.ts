"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { Board } from "@/lib/types";
import { queryKeys } from "./keys";

export function useBoards(workspaceId: string) {
  return useQuery({
    queryKey: queryKeys.boards(workspaceId),
    queryFn: async () =>
      (await api.get<{ boards: Board[] }>(`/workspaces/${workspaceId}/boards`)).data.boards,
  });
}

export function useCreateBoard(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string }) =>
      (await api.post<{ board: Board }>(`/workspaces/${workspaceId}/boards`, input)).data.board,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.boards(workspaceId) }),
  });
}
