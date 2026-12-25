"use client";

import { BellIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
import { cn } from "@/lib/cn";
import { formatTimeAgo } from "@/lib/format";
import type { AppNotification } from "@/lib/types";
import { useMarkRead, useNotifications } from "@/queries/notifications";

type Placement = "sidebar" | "header";

// "sidebar": opens beside the sidebar. "header" (phones): opens full width under the top bar.
const panelPlacement: Record<Placement, string> = {
  sidebar: "absolute top-0 left-full ml-3 w-96",
  header: "absolute inset-x-2 top-full mt-1",
};

export function NotificationBell({ placement, onNavigate }: { placement: Placement; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const { data } = useNotifications();
  const unread = data?.unreadCount ?? 0;

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    // A click anywhere else closes it.
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div
      ref={wrapperRef}
      // Tabbing out of the list closes it too.
      onBlur={(event) => {
        if (open && !wrapperRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
      className={cn(placement === "sidebar" && "relative")}
    >
      <IconButton
        ref={buttonRef}
        label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        className={cn("relative", open && "bg-surface-hover text-fg")}
      >
        <BellIcon size={20} aria-hidden />
        {unread > 0 ? (
          <span
            aria-hidden // the button's label says the number
            className="absolute top-1 right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-action px-1 text-[11px] leading-none font-semibold text-action-fg"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </IconButton>

      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label="Notifications"
          tabIndex={-1}
          data-lenis-prevent
          className={cn(
            "z-30 flex flex-col overflow-hidden rounded-2xl border border-border bg-surface text-fg shadow-xl outline-none",
            panelPlacement[placement],
          )}
        >
          <Panel
            onOpenItem={() => {
              setOpen(false);
              onNavigate?.();
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

function Panel({ onOpenItem }: { onOpenItem: () => void }) {
  const { data, isPending, isError, refetch } = useNotifications();
  const markRead = useMarkRead();

  return (
    <>
      <div className="flex items-center justify-between gap-4 border-b border-border py-2 pr-2 pl-4">
        <h2 className="title-3">Notifications</h2>
        {data && data.unreadCount > 0 ? (
          <Button variant="ghost" size="sm" onClick={() => markRead.mutate(undefined)}>
            Mark all read
          </Button>
        ) : (
          <span className="h-8" aria-hidden /> // keeps the header the same height
        )}
      </div>

      {isPending ? (
        <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Loading notifications">
          <Skeleton className="h-5 w-64" />
          <Skeleton className="h-4 w-40" />
        </div>
      ) : isError ? (
        <div className="flex items-center justify-between gap-4 p-4">
          <p className="caption-2 text-error">Couldn&apos;t load notifications.</p>
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : data.notifications.length === 0 ? (
        <p className="p-4 caption-2 text-fg-subtle">No notifications yet.</p>
      ) : (
        <ul className="max-h-[min(28rem,calc(100dvh-8rem))] divide-y divide-border overflow-y-auto overscroll-contain">
          {data.notifications.map((notification) => (
            <li key={notification.id}>
              <Row
                notification={notification}
                onOpen={() => {
                  if (!notification.readAt) markRead.mutate([notification.id]);
                  onOpenItem();
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Row({ notification, onOpen }: { notification: AppNotification; onOpen: () => void }) {
  const p = notification.payload;
  const unread = !notification.readAt;

  return (
    <Link
      href={`/w/${p.workspaceId}/b/${p.boardId}`}
      onClick={onOpen}
      className="flex gap-3 px-4 py-3 transition-colors duration-300 hover:bg-surface-hover"
    >
      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread ? "bg-action" : "bg-transparent")} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={cn("break-words", unread ? "body-5" : "body-6 text-fg-subtle")}>
          {unread ? <span className="sr-only">Unread: </span> : null}
          {p.actorName} {notification.type === "task.commented" ? "commented on" : "assigned you"} &ldquo;{p.taskTitle}&rdquo;
        </span>
        <span className="truncate caption-5 text-fg-subtle">
          {p.boardName} · {p.workspaceName} ·{" "}
          <time dateTime={notification.createdAt}>{formatTimeAgo(notification.createdAt)}</time>
        </span>
      </span>
    </Link>
  );
}
