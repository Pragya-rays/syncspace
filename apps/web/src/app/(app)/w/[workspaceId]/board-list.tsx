"use client";

import { KanbanIcon, PlusIcon } from "@phosphor-icons/react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { FormError, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { getErrorMessage, getFieldErrors, getStatus } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { can } from "@/lib/roles";
import { useBoards, useCreateBoard } from "@/queries/boards";
import { useCurrentWorkspace, useWorkspaceId } from "@/queries/workspaces";

export function BoardList() {
  const workspaceId = useWorkspaceId();
  const { data: workspace } = useCurrentWorkspace();
  const { data: boards, isPending, isError, refetch } = useBoards(workspaceId);
  const [createOpen, setCreateOpen] = useState(false);

  // Viewers don't see the button at all. If they forced the request anyway,
  // the server would answer 403: the UI is a convenience, not the security.
  const canCreate = can(workspace, "board:create");
  const createButton = canCreate ? (
    <Button onClick={() => setCreateOpen(true)}>
      <PlusIcon size={16} weight="bold" aria-hidden />
      New board
    </Button>
  ) : null;

  return (
    <section aria-labelledby="boards-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="boards-heading" className="heading-6">
          Boards
        </h2>
        {boards && boards.length > 0 ? createButton : null}
      </div>

      {isPending ? (
        <div
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
          aria-label="Loading boards"
        >
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState
          title="We couldn't load the boards"
          description="Check your connection and try again."
          action={<Button onClick={() => refetch()}>Try again</Button>}
        />
      ) : boards.length === 0 ? (
        <EmptyState
          icon={<KanbanIcon size={24} aria-hidden />}
          title="No boards yet"
          description={
            canCreate
              ? "A board holds your team's tasks in columns: To Do, In Progress and Done."
              : "When someone creates a board, it shows up here."
          }
          action={createButton}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((board) => (
            <li
              key={board.id}
              className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4"
            >
              <span className="flex size-10 items-center justify-center rounded-lg bg-action-subtle text-action">
                <KanbanIcon size={20} aria-hidden />
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="truncate title-3">{board.name}</h3>
                <p className="caption-5 text-fg-subtle">Created {formatDate(board.createdAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {canCreate ? (
        <CreateBoardDialog workspaceId={workspaceId} open={createOpen} onClose={() => setCreateOpen(false)} />
      ) : null}
    </section>
  );
}

function CreateBoardDialog({
  workspaceId,
  open,
  onClose,
}: {
  workspaceId: string;
  open: boolean;
  onClose: () => void;
}) {
  const create = useCreateBoard(workspaceId);

  function handleClose() {
    create.reset();
    onClose();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name"));
    create.mutate(
      { name },
      {
        onSuccess: (board) => {
          toast.success(`Board ${board.name} created.`);
          handleClose();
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
      title="New board"
      description="It starts with three columns: To Do, In Progress and Done."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <FormError message={formError} />
        <TextField
          label="Board name"
          name="name"
          placeholder="Launch plan"
          autoComplete="off"
          required
          maxLength={80}
          error={fieldErrors.name}
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Create board"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
