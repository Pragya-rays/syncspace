"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { disconnectLive } from "@/lib/live";
import type { User } from "@/lib/types";
import { queryKeys } from "./keys";

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => (await api.get<{ user: User }>("/auth/me")).data.user,
    staleTime: 5 * 60 * 1000, // rarely changes
  });
}

type Credentials = { email: string; password: string };

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Credentials) =>
      (await api.post<{ user: User }>("/auth/login", input)).data.user,
    // Seed the cache so the next page doesn't ask /me again.
    onSuccess: (user) => queryClient.setQueryData(queryKeys.me, user),
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Credentials & { name: string }) =>
      (await api.post<{ user: User }>("/auth/register", input)).data.user,
    onSuccess: (user) => queryClient.setQueryData(queryKeys.me, user),
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (input: { email: string }) => api.post("/auth/forgot-password", input),
  });
}

export function useResetPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { token: string; password: string }) => api.post("/auth/reset-password", input),
    // Every session was signed out, this one included.
    onSuccess: () => {
      disconnectLive();
      queryClient.clear();
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/auth/logout"),
    // Clear everything so the next user never sees the previous user's data.
    onSettled: () => {
      disconnectLive();
      queryClient.clear();
    },
  });
}
