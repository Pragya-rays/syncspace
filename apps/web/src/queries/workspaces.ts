"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { api } from "@/lib/api-client";
import type { TemplateKey } from "@/lib/templates";
import type { WorkspaceDetail, WorkspaceSummary } from "@/lib/types";
import { queryKeys } from "./keys";

export function useWorkspaces() {
  return useQuery({
    queryKey: queryKeys.workspaces,
    queryFn: async () => (await api.get<{ workspaces: WorkspaceSummary[] }>("/workspaces")).data.workspaces,
  });
}

export function useWorkspace(workspaceId: string) {
  return useQuery({
    queryKey: queryKeys.workspace(workspaceId),
    queryFn: async () =>
      (await api.get<{ workspace: WorkspaceDetail }>(`/workspaces/${workspaceId}`)).data.workspace,
  });
}

/** The workspace id from the URL /w/[workspaceId]/... */
export function useWorkspaceId(): string {
  const params = useParams<{ workspaceId: string }>();
  return params.workspaceId;
}

/** The workspace of the current page. Every component can call this: one shared request. */
export function useCurrentWorkspace() {
  return useWorkspace(useWorkspaceId());
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    // template (optional): start with a ready-made first board, see lib/templates.ts.
    mutationFn: async (input: { name: string; template?: TemplateKey }) =>
      (await api.post<{ workspace: WorkspaceSummary }>("/workspaces", input)).data.workspace,
    // exact: true → refetch the LIST only, not every workspace nested under it.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.workspaces, exact: true }),
  });
}

export function useRenameWorkspace(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string }) => api.patch(`/workspaces/${workspaceId}`, input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.workspaces, exact: true }),
        queryClient.invalidateQueries({ queryKey: queryKeys.workspace(workspaceId), exact: true }),
      ]),
  });
}

export function useDeleteWorkspace(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.delete(`/workspaces/${workspaceId}`),
    onSuccess: () => {
      // Drop everything cached about the deleted workspace, then refresh the list.
      queryClient.removeQueries({ queryKey: queryKeys.workspace(workspaceId) });
      return queryClient.invalidateQueries({ queryKey: queryKeys.workspaces, exact: true });
    },
  });
}
