"use client";

import { CaretRightIcon, PlusIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ColumnFlow } from "@/components/ui/column-flow";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { RoleBadge } from "@/components/ui/identity";
import { formatDate } from "@/lib/format";
import { TEMPLATES, type TemplateKey } from "@/lib/templates";
import { useWorkspaces } from "@/queries/workspaces";
import { CreateWorkspaceDialog } from "../_components/create-workspace-dialog";

export function WorkspaceList({ initialTemplate }: { initialTemplate?: TemplateKey }) {
  const { data: workspaces, isPending, isError, refetch } = useWorkspaces();
  // Arriving with ?template=... opens the dialog straight away.
  const [createOpen, setCreateOpen] = useState(initialTemplate !== undefined);
  const [template, setTemplate] = useState(initialTemplate);
  const openCreate = (key?: TemplateKey) => {
    setTemplate(key);
    setCreateOpen(true);
  };

  // So a refresh doesn't reopen the dialog. replaceState, not router.replace: it can't
  // race the redirect after "Create".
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
        <Button onClick={() => openCreate()}>
          <PlusIcon size={16} weight="bold" aria-hidden />
          New workspace
        </Button>
      </header>

      {isPending ? (
        <ul className="flex flex-col gap-2" aria-busy="true" aria-label="Loading workspaces">
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <Skeleton className="h-14 rounded-2xl" />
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
        <section aria-labelledby="start-title" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="start-title" className="title-2">
              Start your first workspace
            </h2>
            <p className="body-6 text-fg-subtle">
              Pick the board closest to how your team works. Got an invite link instead? Open it and you'll land in
              that team's workspace.
            </p>
          </div>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
            {TEMPLATES.map((t) => (
              <li key={t.key}>
                <button
                  type="button"
                  onClick={() => openCreate(t.key)}
                  className="group grid w-full gap-1 rounded-2xl px-4 py-3 text-left transition-colors duration-300 hover:bg-surface-hover md:grid-cols-[14rem_minmax(0,1fr)_auto] md:items-center md:gap-6"
                >
                  <span className="title-4">{t.team}</span>
                  <span className="caption-2 text-fg-subtle">
                    <ColumnFlow columns={t.columns} />
                  </span>
                  <CaretRightIcon
                    size={14}
                    aria-hidden
                    className="hidden text-fg-subtle transition-transform duration-300 group-hover:translate-x-1 md:block"
                  />
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => openCreate()}
                className="w-full rounded-2xl px-4 py-3 text-left caption-1 text-action transition-colors duration-300 hover:bg-surface-hover"
              >
                Or start blank
              </button>
            </li>
          </ul>
        </section>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {workspaces.map((workspace) => (
            <li key={workspace.id}>
              <Link href={`/w/${workspace.id}`} className="group flex items-center gap-4 rounded-2xl px-4 py-3 transition-colors duration-300 hover:bg-surface-hover">
                <h2 className="min-w-0 truncate font-display title-3">{workspace.name}</h2>
                <RoleBadge role={workspace.role} />
                <span className="ml-auto shrink-0 caption-5 text-fg-subtle max-sm:hidden">
                  Created {formatDate(workspace.createdAt)}
                </span>
                <CaretRightIcon
                  size={14}
                  aria-hidden
                  className="shrink-0 text-fg-subtle transition-transform duration-300 group-hover:translate-x-1 max-sm:ml-auto"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CreateWorkspaceDialog open={createOpen} onClose={() => setCreateOpen(false)} initialTemplate={template} />
    </>
  );
}
