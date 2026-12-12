"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "@/lib/api-client";
import { getLiveSocket } from "@/lib/live";
import type { AppNotification, NotificationPage } from "@/lib/types";
import { queryKeys } from "./keys";

/** Your newest notifications and how many are unread. */
export function useNotifications() {
  return useQuery({
    queryKey: queryKeys.notifications,
    queryFn: async () => (await api.get<NotificationPage>("/notifications")).data,
  });
}

/** Pass ids to mark those read, or nothing to mark all of them. */
export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids?: string[]) =>
      (await api.post<{ unreadCount: number }>("/notifications/read", ids ? { ids } : {})).data,
    // Clear the dots straight away; the server's count replaces ours when it answers.
    onMutate: (ids) => {
      const readAt = new Date().toISOString();
      queryClient.setQueryData<NotificationPage>(queryKeys.notifications, (page) => {
        if (!page) return page;
        let cleared = 0;
        const notifications = page.notifications.map((n) => {
          if (n.readAt || (ids && !ids.includes(n.id))) return n;
          cleared += 1;
          return { ...n, readAt };
        });
        const unreadCount = ids ? Math.max(0, page.unreadCount - cleared) : 0;
        return { ...page, notifications, unreadCount };
      });
    },
    onSuccess: ({ unreadCount }) =>
      queryClient.setQueryData<NotificationPage>(queryKeys.notifications, (page) =>
        page ? { ...page, unreadCount } : page,
      ),
    onError: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}

/** Adds new notifications as they arrive. Used once, in the app shell. */
export function useLiveNotifications() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = getLiveSocket();
    const key = queryKeys.notifications;
    const refetch = () => void queryClient.invalidateQueries({ queryKey: key });

    const onNew = (notification: AppNotification) => {
      queryClient.setQueryData<NotificationPage>(key, (page) => {
        if (!page || page.notifications.some((n) => n.id === notification.id)) return page;
        return {
          ...page,
          notifications: [notification, ...page.notifications],
          unreadCount: page.unreadCount + (notification.readAt ? 0 : 1),
        };
      });
      // A fetch already on its way may not include it, so fetch again.
      if (queryClient.isFetching({ queryKey: key }) > 0) refetch();
    };
    // After a reconnect, fetch again: some may have arrived while we were offline.
    let connectedBefore = socket.connected;
    const onConnect = () => {
      if (connectedBefore) refetch();
      connectedBefore = true;
    };

    socket.on("notification:new", onNew);
    socket.on("connect", onConnect);
    return () => {
      socket.off("notification:new", onNew);
      socket.off("connect", onConnect);
    };
  }, [queryClient]);
}
