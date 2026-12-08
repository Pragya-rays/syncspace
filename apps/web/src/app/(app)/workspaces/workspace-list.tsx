"use client";

import { ArrowRightIcon, PlusIcon, UsersThreeIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { RoleBadge } from "@/components/ui/identity";
import { formatDate } from "@/lib/format";
import type { TemplateKey } from "@/lib/templates";
import { useWorkspaces } from "@/queries/workspaces";
import { CreateWorkspaceDialog } from "../_components/create-workspace-dialog";

export function WorkspaceList({ initialTemplate }: { initialTemplate?: TemplateKey }) {
  const { data: workspaces, isPending, isError, refetch } = useWorkspaces();
  // Arriving with ?template=... opens the dialog straight away.
  const [createOpen, setCreateOpen] = useState(initialTemplate !== undefined);
  const openCreate = () => setCreateOpen(true);

  // Drop ?template= from the address bar once it has done its job, so a refresh
  // doesn't reopen the dialog. history.replaceState (not router.replace) changes
  // only the URL: no re-render, and it can't race the redirect after "Create".
  useEffect(() => {
    if (initialTemplate) window.history.replaceState(null, "", "/workspaces");
  }, [initialTemplate]);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="heading-4">Your workspaces</h1>
          <p className="body-6 text-fg-subtle">Every team you belong to, and your role in it.</p>
        </div>
        <Button onClick={openCreate}>
          <PlusIcon size={16} weight="bold" aria-hidden />
          New workspace
        </Button>
      </header>

      {isPending ? (
        <ul
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
          aria-label="Loading workspaces"
        >
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <Skeleton className="h-32 rounded-2xl" />
            </li>
          ))}
        </ul>
      ) : isError ? (
        <ErrorState
          title="We couldn't load your workspaces"
          description="Check your connection and try again."
          action={<Button onClick={() => refetch()}>Try again</Button>}
        />
      ) : workspaces.length === 0 ? (
        <EmptyState
          icon={<UsersThreeIcon size={24} aria-hidden />}
          title="No workspaces yet"
          description="Create one for your team, or open an invite link someone sent you."
          action={<Button onClick={openCreate}>Create your first workspace</Button>}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((workspace) => (
            <li key={workspace.id}>
              <Link
                href={`/w/${workspace.id}`}
                className="group flex h-full flex-col gap-4 rounded-2xl border border-border bg-surface p-4 transition-colors duration-300 hover:border-border-strong"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    aria-hidden
                    className="flex size-10 items-center justify-center rounded-lg bg-action-subtle title-3 text-action"
                  >
                    {workspace.name.charAt(0).toUpperCase()}
                  </span>
                  <RoleBadge role={workspace.role} />
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="truncate title-3">{workspace.name}</h2>
                  <p className="caption-5 text-fg-subtle">Created {formatDate(workspace.createdAt)}</p>
                </div>
                <span className="mt-auto inline-flex items-center gap-1 caption-1 text-action">
                  Open
                  <ArrowRightIcon
                    size={14}
                    aria-hidden
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CreateWorkspaceDialog open={createOpen} onClose={() => setCreateOpen(false)} initialTemplate={initialTemplate} />
    </>
  );
}
