"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { AssignableRole, Invite, InvitePreview, WorkspaceSummary } from "@/lib/types";
import { queryKeys } from "./keys";

export function useInvites(workspaceId: string, { enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: queryKeys.invites(workspaceId),
    queryFn: async () =>
      (await api.get<{ invites: Invite[] }>(`/workspaces/${workspaceId}/invites`)).data.invites,
    // Only owners/admins may list invites. Don't even ask if we know the answer is 403.
    enabled,
  });
}

export function useCreateInvite(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { email: string; role: AssignableRole }) =>
      (await api.post<{ invite: Invite; inviteUrl: string }>(`/workspaces/${workspaceId}/invites`, input))
        .data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.invites(workspaceId) }),
  });
}

export function useRevokeInvite(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) => api.delete(`/workspaces/${workspaceId}/invites/${inviteId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.invites(workspaceId) }),
  });
}

export function useInvitePreview(token: string) {
  return useQuery({
    queryKey: queryKeys.invitePreview(token),
    queryFn: async () => (await api.get<{ invite: InvitePreview }>(`/invites/${token}`)).data.invite,
  });
}

export function useAcceptInvite(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      (await api.post<{ workspace: WorkspaceSummary }>(`/invites/${token}/accept`)).data.workspace,
    // Refresh the sidebar list. (Not the preview: it would flip to "already used"
    // for a split second before the page navigates away.)
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.workspaces, exact: true }),
  });
}
