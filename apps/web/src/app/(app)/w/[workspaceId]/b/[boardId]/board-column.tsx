"use client";

import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { DotsSixIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { type FormEvent, type KeyboardEvent, type ReactNode, useState } from "react";
import { toast } from "sonner";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/errors";
import type { Column, Task } from "@/lib/types";
import { useCreateTask, useDeleteColumn, useRenameColumn } from "@/queries/board";
import { SortableTaskCard, TaskCardView } from "./task-card";

type Ids = { workspaceId: string; boardId: string };

export type ColumnPermissions = {
  canManageColumns: boolean;
  canCreateTasks: boolean;
  canMoveTasks: boolean;
};

// Also a drop target, so cards can be dropped into an empty column.
export function SortableColumn({
  ids,
  column,
  tasks,
  permissions,
  onOpenTask,
}: {
  ids: Ids;
  column: Column;
  /** The draft order while dragging, not the server's. */
  tasks: Task[];
  permissions: ColumnPermissions;
  onOpenTask: (taskId: string) => void;
}) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: column.id,
    data: { type: "column" },
    // Only dragging is role-limited; dropping cards in must work for anyone who can move them.
    disabled: { draggable: !permissions.canManageColumns, droppable: false },
  });

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      aria-label={column.name}
      className={cn(
        "flex max-h-full w-72 shrink-0 flex-col gap-2 rounded-2xl bg-surface-selected p-2",
        isDragging && "opacity-40",
      )}
    >
      <ColumnHeader
        ids={ids}
        column={column}
        count={tasks.length}
        canManage={permissions.canManageColumns}
        handle={
          permissions.canManageColumns ? (
            <button
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              aria-label={`Move column ${column.name}`}
              className="flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-fg-faint transition-colors duration-300 hover:bg-surface-hover hover:text-fg active:cursor-grabbing"
            >
              <DotsSixIcon size={16} weight="bold" aria-hidden />
            </button>
          ) : null
        }
      />

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        {/* min-h: an empty column still has an area you can see and drop onto. */}
        <ol className="flex min-h-16 flex-col gap-2" aria-label={`Cards in ${column.name}`}>
          {tasks.map((task) => (
            <SortableTaskCard
              key={task.id}
              task={task}
              canDrag={permissions.canMoveTasks}
              onOpen={() => onOpenTask(task.id)}
            />
          ))}
          {tasks.length === 0 ? (
            <li className="flex h-16 items-center justify-center rounded-lg border border-dashed border-border-strong caption-2 text-fg-subtle">
              {permissions.canMoveTasks ? "Drop cards here" : "No cards"}
            </li>
          ) : null}
        </ol>
      </SortableContext>

      {permissions.canCreateTasks ? <AddCard ids={ids} columnId={column.id} /> : null}
    </section>
  );
}

export function ColumnOverlay({ column, tasks }: { column: Column; tasks: Task[] }) {
  return (
    <div className="flex w-72 rotate-1 flex-col gap-2 rounded-2xl bg-surface-selected p-2 shadow-xl">
      <div className="flex items-center gap-2 px-2 py-1">
        <h3 className="truncate title-4">{column.name}</h3>
        <span className="caption-5 text-fg-subtle">{tasks.length}</span>
      </div>
      {tasks.slice(0, 4).map((task) => (
        <TaskCardView key={task.id} task={task} />
      ))}
    </div>
  );
}

function ColumnHeader({
  ids,
  column,
  count,
  canManage,
  handle,
}: {
  ids: Ids;
  column: Column;
  count: number;
  canManage: boolean;
  handle: ReactNode;
}) {
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const rename = useRenameColumn(ids);
  const remove = useDeleteColumn(ids);

  function save(name: string) {
    setRenaming(false);
    const trimmed = name.trim();
    if (!trimmed || trimmed === column.name) return;
    rename.mutate(
      { columnId: column.id, name: trimmed },
      { onError: (error) => toast.error(`Couldn't rename the column. ${getErrorMessage(error)}`) },
    );
  }

  return (
    // Tools show on hover or focus, and always on touch screens.
    <div className="group/header flex items-center gap-1 pl-2">
      {renaming ? (
        <input
          autoFocus
          defaultValue={column.name}
          maxLength={40}
          aria-label="Column name"
          onBlur={(e) => save(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setRenaming(false);
          }}
          className="min-w-0 flex-1 rounded-md border border-action bg-surface px-2 py-1 title-4 outline-none"
        />
      ) : (
        <h3 className="min-w-0 flex-1 truncate py-1 title-4">
          {column.name} <span className="caption-5 text-fg-subtle">{count}</span>
        </h3>
      )}
      {canManage && !renaming ? (
        <div className="flex items-center gap-1 opacity-0 transition-opacity duration-300 group-hover/header:opacity-100 group-focus-within/header:opacity-100 [@media(hover:none)]:opacity-100">
          <IconButton label={`Rename column ${column.name}`} className="size-8" onClick={() => setRenaming(true)}>
            <PencilSimpleIcon size={16} aria-hidden />
          </IconButton>
          <IconButton label={`Delete column ${column.name}`} className="size-8" onClick={() => setConfirmDelete(true)}>
            <TrashIcon size={16} aria-hidden />
          </IconButton>
        </div>
      ) : null}
      {handle ? (
        <div className="opacity-0 transition-opacity duration-300 group-hover/header:opacity-100 group-focus-within/header:opacity-100 [@media(hover:none)]:opacity-100">
          {handle}
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${column.name}?`}
        description={
          count > 0
            ? `Its ${count === 1 ? "card" : `${count} cards`} will be deleted too. This can't be undone.`
            : "This can't be undone."
        }
        confirmLabel="Delete column"
        pending={remove.isPending}
        onConfirm={() => {
          setConfirmDelete(false);
          remove.mutate(column.id, {
            onSuccess: () => toast.success(`Column ${column.name} deleted.`),
            onError: (error) => toast.error(`Couldn't delete the column. ${getErrorMessage(error)}`),
          });
        }}
      />
    </div>
  );
}

// Stays open after adding so several cards can be typed in a row.
function AddCard({ ids, columnId }: { ids: Ids; columnId: string }) {
  const [open, setOpen] = useState(false);
  const create = useCreateTask(ids);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get("title")).trim();
    if (!title) return;
    create.mutate(
      { columnId, title },
      {
        onSuccess: () => form.reset(),
        onError: (error) => toast.error(`Couldn't add the card. ${getErrorMessage(error)}`),
      },
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape") setOpen(false);
  }

  if (!open) {
    return (
      <Button variant="ghost" size="sm" className="justify-start px-2 py-2" onClick={() => setOpen(true)}>
        <PlusIcon size={16} aria-hidden />
        Add card
      </Button>
    );
  }

  return (
    <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="flex flex-col gap-2">
      <input
        name="title"
        autoFocus
        required
        maxLength={200}
        aria-label="Card title"
        placeholder="What needs doing?"
        autoComplete="off"
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 body-6 placeholder:text-fg-faint focus-visible:border-action focus-visible:outline-none"
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" className="px-3 py-1" disabled={create.isPending}>
          {create.isPending ? "Adding…" : "Add card"}
        </Button>
        <Button variant="ghost" size="sm" className="px-3 py-1" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
