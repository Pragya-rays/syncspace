"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormError, TextField } from "@/components/ui/field";
import { getErrorMessage, getFieldErrors, getStatus } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { ROLE_LABEL, can } from "@/lib/roles";
import type { WorkspaceDetail } from "@/lib/types";
import { useCurrentWorkspace, useDeleteWorkspace, useRenameWorkspace } from "@/queries/workspaces";

export function SettingsPanel() {
  const { data: workspace } = useCurrentWorkspace();
  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-6">
      <GeneralSection workspace={workspace} />
      {can(workspace, "workspace:delete") ? <DangerSection workspace={workspace} /> : null}
    </div>
  );
}

function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-6">
      <div className="flex flex-col gap-1">
        <h2 className="title-2">{title}</h2>
        <p className="body-6 text-fg-subtle">{description}</p>
      </div>
      {children}
    </section>
  );
}

function GeneralSection({ workspace }: { workspace: WorkspaceDetail }) {
  const rename = useRenameWorkspace(workspace.id);
  const canRename = can(workspace, "workspace:update");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    rename.mutate({ name }, { onSuccess: () => toast.success("Workspace renamed.") });
  }

  const fieldErrors = getFieldErrors(rename.error);
  const formError =
    rename.isError && getStatus(rename.error) !== 400 ? getErrorMessage(rename.error) : undefined;

  return (
    <SettingsCard
      title="General"
      description={
        canRename
          ? "The name everyone in the workspace sees."
          : `Only owners and admins can change these. You're ${ROLE_LABEL[workspace.role].toLowerCase()} here.`
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormError message={formError} />
        <TextField
          // key: when the name changes on the server, reset the field to the new value.
          key={workspace.name}
          label="Workspace name"
          name="name"
          defaultValue={workspace.name}
          autoComplete="off"
          required
          maxLength={50}
          disabled={!canRename}
          error={fieldErrors.name}
        />
        <p className="caption-5 text-fg-subtle">Created {formatDate(workspace.createdAt)}</p>
        {canRename ? (
          <Button type="submit" className="self-start" disabled={rename.isPending}>
            {rename.isPending ? "Saving…" : "Save changes"}
          </Button>
        ) : null}
      </form>
    </SettingsCard>
  );
}

function DangerSection({ workspace }: { workspace: WorkspaceDetail }) {
  const router = useRouter();
  const remove = useDeleteWorkspace(workspace.id);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");

  function close() {
    setOpen(false);
    setTyped("");
  }

  function handleDelete() {
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success(`${workspace.name} was deleted.`);
        router.replace("/workspaces");
      },
      onError: (err) => toast.error(getErrorMessage(err)),
    });
  }

  return (
    <SettingsCard
      title="Delete workspace"
      description="Deletes every board, task and membership in it, for everyone. This can't be undone."
    >
      <Button variant="danger" className="self-start" onClick={() => setOpen(true)}>
        Delete workspace
      </Button>
      <ConfirmDialog
        open={open}
        onClose={close}
        onConfirm={handleDelete}
        pending={remove.isPending}
        confirmDisabled={typed !== workspace.name}
        title={`Delete ${workspace.name}?`}
        description="Everything in it is gone for good, for every member."
        confirmLabel="Delete forever"
      >
        <TextField
          label={`Type ${workspace.name} to confirm`}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
      </ConfirmDialog>
    </SettingsCard>
  );
}
