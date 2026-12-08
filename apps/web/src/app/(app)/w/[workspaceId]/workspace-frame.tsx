"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { RoleBadge } from "@/components/ui/identity";
import { cn } from "@/lib/cn";
import { getStatus } from "@/lib/errors";
import { useCurrentWorkspace, useWorkspaceId } from "@/queries/workspaces";

/** The workspace header and tabs, shared by boards, members and settings. */
export function WorkspaceFrame({ children }: { children: ReactNode }) {
  const workspaceId = useWorkspaceId();
  const { data: workspace, isPending, error, refetch } = useCurrentWorkspace();

  if (isPending) {
    return (
      <div className="flex flex-col gap-8" aria-busy="true" aria-label="Loading workspace">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (error) {
    // The API answers 404 both for "doesn't exist" and "you're not a member"
    // (DAY3.md 2.4), so we can't tell, and neither can an attacker.
    return getStatus(error) === 404 ? (
      <ErrorState
        title="Workspace not found"
        description="It may have been deleted, or you're not a member of it."
        action={<ButtonLink href="/workspaces">Back to my workspaces</ButtonLink>}
      />
    ) : (
      <ErrorState
        title="We couldn't load this workspace"
        description="Check your connection and try again."
        action={<Button onClick={() => refetch()}>Try again</Button>}
      />
    );
  }

  const tabs = [
    { href: `/w/${workspaceId}`, label: "Boards" },
    { href: `/w/${workspaceId}/members`, label: "Members" },
    { href: `/w/${workspaceId}/settings`, label: "Settings" },
  ];

  return (
    <>
      <header className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="min-w-0 truncate heading-4">{workspace.name}</h1>
          <RoleBadge role={workspace.role} />
        </div>
        <Tabs tabs={tabs} />
      </header>
      {children}
    </>
  );
}

function Tabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Workspace sections"
      className="flex gap-1 overflow-x-auto rounded-xl bg-surface-selected p-1 self-start"
    >
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-lg px-3 py-1 button-sm transition-colors duration-300",
              active ? "bg-surface text-fg shadow-sm" : "text-fg-subtle hover:text-fg",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
