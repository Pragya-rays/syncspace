"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { ActivityPage } from "@/lib/types";
import { queryKeys } from "./keys";

/** The workspace's history, newest first, a page at a time. */
export function useActivity(workspaceId: string) {
  return useInfiniteQuery({
    queryKey: queryKeys.activity(workspaceId),
    queryFn: async ({ pageParam }) =>
      (
        await api.get<ActivityPage>(`/workspaces/${workspaceId}/activity`, {
          params: pageParam ? { before: pageParam } : undefined,
        })
      ).data,
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextBefore,
  });
}
