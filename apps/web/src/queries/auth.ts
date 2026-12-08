"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { User } from "@/lib/types";
import { queryKeys } from "./keys";

/**
 * "Who is logged in?" Every protected page uses this. If the access token expired,
 * the API client refreshes it behind the scenes; if the whole session is over,
 * this query ends in a 401 error and the app shell redirects to /login.
 */
export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => (await api.get<{ user: User }>("/auth/me")).data.user,
    staleTime: 5 * 60 * 1000, // who I am rarely changes: reuse the answer for 5 minutes
  });
}

type Credentials = { email: string; password: string };

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Credentials) =>
      (await api.post<{ user: User }>("/auth/login", input)).data.user,
    // The response already says who we are: put it in the cache so the next page
    // doesn't have to ask /me again.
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

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/auth/logout"),
    // Forget EVERYTHING cached: the next person on this computer must not see
    // the previous user's workspaces for even a split second.
    onSettled: () => queryClient.clear(),
  });
}
