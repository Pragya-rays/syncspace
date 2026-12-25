"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "@/lib/api-client";
import { type CommentEvents, getLiveSocket } from "@/lib/live";
import type { CommentPage } from "@/lib/types";
import { queryKeys } from "./keys";

type Ids = { workspaceId: string; boardId: string; taskId: string };

const commentsUrl = ({ workspaceId, boardId, taskId }: Ids) =>
  `/workspaces/${workspaceId}/boards/${boardId}/tasks/${taskId}/comments`;

/** A card's comments, newest first, a page at a time. Stays in step with other people's changes. */
export function useComments(ids: Ids) {
  const { workspaceId, boardId, taskId } = ids;
  const queryClient = useQueryClient();

  // useLiveBoard has already joined the board, and its reload after a reconnect covers comments too.
  useEffect(() => {
    const socket = getLiveSocket();
    // Refetch, not patch: the next page starts at a comment's id, which may just have been deleted.
    const onChange = (payload: { taskId: string }) => {
      if (payload.taskId !== taskId) return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.comments(workspaceId, boardId, taskId) });
    };
    const events: (keyof CommentEvents)[] = ["comment:created", "comment:updated", "comment:deleted"];
    for (const event of events) socket.on(event, onChange);
    return () => {
      for (const event of events) socket.off(event, onChange);
    };
  }, [workspaceId, boardId, taskId, queryClient]);

  return useInfiniteQuery({
    queryKey: queryKeys.comments(workspaceId, boardId, taskId),
    queryFn: async ({ pageParam }) =>
      (await api.get<CommentPage>(commentsUrl(ids), { params: pageParam ? { before: pageParam } : undefined })).data,
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextBefore,
  });
}

export function useAddComment(ids: Ids) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.post(commentsUrl(ids), { body }),
    // Returned, so the button stays busy until the new comment is in the list.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.comments(ids.workspaceId, ids.boardId, ids.taskId) }),
  });
}
