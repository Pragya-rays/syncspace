"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormError, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { getErrorMessage, getFieldErrors, getStatus } from "@/lib/errors";
import { useCreateWorkspace } from "@/queries/workspaces";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Called after the new workspace opens (the mobile menu closes itself). */
  onCreated?: () => void;
};

export function CreateWorkspaceDialog({ open, onClose, onCreated }: Props) {
  const router = useRouter();
  const create = useCreateWorkspace();

  function handleClose() {
    create.reset(); // forget the last error, so it isn't shown next time
    onClose();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    create.mutate(
      { name },
      {
        onSuccess: (workspace) => {
          toast.success(`${workspace.name} is ready. You're its owner.`);
          handleClose();
          onCreated?.();
          router.push(`/w/${workspace.id}`);
        },
      },
    );
  }

  const fieldErrors = getFieldErrors(create.error);
  const formError =
    create.isError && getStatus(create.error) !== 400 ? getErrorMessage(create.error) : undefined;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="New workspace"
      description="A shared space for one team. You can invite people right after."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <FormError message={formError} />
        <TextField
          label="Workspace name"
          name="name"
          placeholder="Product team"
          autoComplete="off"
          required
          maxLength={50}
          error={fieldErrors.name}
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Create workspace"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
