"use client";

import { SquareIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormError, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/cn";
import { getErrorMessage, getFieldErrors, getStatus } from "@/lib/errors";
import { findTemplate, TEMPLATES, type TemplateKey } from "@/lib/templates";
import { useCreateWorkspace } from "@/queries/workspaces";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Called after the new workspace opens (the mobile menu closes itself). */
  onCreated?: () => void;
  /** Preselect a template, e.g. when coming from "Use this template" on the home page. */
  initialTemplate?: TemplateKey;
};

export function CreateWorkspaceDialog({ open, onClose, onCreated, initialTemplate }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New workspace"
      description="A shared space for one team. You can invite people right after."
    >
      {/* Modal only renders its children while open, so the form (and its selected
          template) starts fresh every time the dialog opens. */}
      <CreateWorkspaceForm onClose={onClose} onCreated={onCreated} initialTemplate={initialTemplate} />
    </Modal>
  );
}

function CreateWorkspaceForm({ onClose, onCreated, initialTemplate }: Omit<Props, "open">) {
  const router = useRouter();
  const create = useCreateWorkspace();
  // "blank" = no template. Controlled, because the caption below shows the columns.
  const [template, setTemplate] = useState<TemplateKey | "blank">(initialTemplate ?? "blank");
  const selected = findTemplate(template);

  function handleClose() {
    create.reset(); // forget the last error, so it isn't shown next time
    onClose();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    create.mutate(
      { name, template: selected?.key },
      {
        onSuccess: (workspace) => {
          toast.success(
            selected
              ? `${workspace.name} is ready with a ${selected.board.toLowerCase()}. You're its owner.`
              : `${workspace.name} is ready. You're its owner.`,
          );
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

  const options = [
    { key: "blank" as const, label: "Blank", icon: SquareIcon },
    ...TEMPLATES.map((t) => ({ key: t.key, label: t.board, icon: t.icon })),
  ];

  return (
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

      {/* A real radio group: arrow keys move between options, screen readers say "3 of 7". */}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 title-4">Start from</legend>
        <div className="grid grid-cols-2 gap-2">
          {options.map(({ key, label, icon: Icon }) => (
            <label
              key={key}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 body-5 text-fg-subtle",
                "transition-colors duration-300 hover:bg-surface-hover hover:text-fg",
                "has-checked:border-action has-checked:bg-action-subtle has-checked:text-fg",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-action",
              )}
            >
              <input
                type="radio"
                name="template"
                value={key}
                checked={template === key}
                onChange={() => setTemplate(key)}
                className="sr-only"
              />
              <Icon size={18} aria-hidden className="shrink-0" />
              <span className="truncate">{label}</span>
            </label>
          ))}
        </div>
        <p className="caption-2 text-fg-subtle" aria-live="polite">
          {selected
            ? `Adds a ${selected.board.toLowerCase()} with ${selected.columns.join(", ")}.`
            : "Starts empty. Add boards whenever you're ready."}
        </p>
      </fieldset>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={handleClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? "Creating…" : "Create workspace"}
        </Button>
      </div>
    </form>
  );
}
