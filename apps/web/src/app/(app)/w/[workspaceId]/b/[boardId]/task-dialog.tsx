"use client";

import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { getErrorMessage } from "@/lib/errors";
import { formatDueDate, toDateInputValue } from "@/lib/format";
import type { Member, Priority, Task } from "@/lib/types";
import { type TaskInput, useDeleteTask, useUpdateTask } from "@/queries/board";
import { PRIORITY_LABEL, PriorityBadge } from "./task-card";
import { TaskComments } from "./task-comments";

type Ids = { workspaceId: string; boardId: string };

/** Read-only for viewers. */
export function TaskDialog({
  ids,
  task,
  columnName,
  members,
  canEdit,
  canDelete,
  canComment,
  onClose,
}: {
  ids: Ids;
  task: Task | undefined;
  columnName: string;
  members: Member[];
  canEdit: boolean;
  canDelete: boolean;
  canComment: boolean;
  onClose: () => void;
}) {
  // Kept separately: opening the confirmation closes the card dialog, which clears `task`.
  const [deleting, setDeleting] = useState<Task | null>(null);
  const update = useUpdateTask(ids);
  const remove = useDeleteTask(ids);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task) return;
    const form = new FormData(event.currentTarget);
    const values: TaskInput = {
      title: String(form.get("title")).trim(),
      description: String(form.get("description")).trim() || null,
      priority: String(form.get("priority")) as Priority,
      dueDate: String(form.get("dueDate")) || null,
      assigneeId: String(form.get("assigneeId")) || null,
    };

    // PATCH only what changed.
    const changed: Partial<TaskInput> = {};
    if (values.title !== task.title) changed.title = values.title;
    if (values.description !== task.description) changed.description = values.description;
    if (values.priority !== task.priority) changed.priority = values.priority;
    if (values.dueDate !== (toDateInputValue(task.dueDate) || null)) changed.dueDate = values.dueDate;
    if (values.assigneeId !== (task.assignee?.id ?? null)) changed.assigneeId = values.assigneeId;

    onClose();
    if (Object.keys(changed).length === 0) return;

    // Pass the member so the optimistic update can show the new assignee's avatar.
    const assignee = members.find((m) => m.user.id === values.assigneeId)?.user;
    update.mutate(
      {
        taskId: task.id,
        input: changed,
        assignee: assignee ? { id: assignee.id, name: assignee.name, avatarUrl: assignee.avatarUrl } : null,
      },
      { onError: (error) => toast.error(`Your changes to "${task.title}" weren't saved. ${getErrorMessage(error)}`) },
    );
  }

  function handleDelete() {
    if (!deleting) return;
    const card = deleting;
    setDeleting(null);
    remove.mutate(card.id, {
      onSuccess: () => toast.success(`Card "${card.title}" deleted.`),
      onError: (error) => toast.error(`Couldn't delete the card. ${getErrorMessage(error)}`),
    });
  }

  return (
    <>
      <Modal
        open={task !== undefined && deleting === null}
        onClose={onClose}
        title={canEdit ? "Edit card" : (task?.title ?? "Card")}
        description={`In ${columnName}`}
      >
        {task && canEdit ? (
          // key: a different card gets a fresh form with its own values.
          <form key={task.id} onSubmit={handleSubmit} className="flex flex-col gap-4">
            <TextField label="Title" name="title" defaultValue={task.title} required maxLength={200} autoComplete="off" />
            <TextAreaField
              label="Description"
              name="description"
              defaultValue={task.description ?? ""}
              maxLength={5000}
              placeholder="Add the details someone needs to get this done"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label="Priority" name="priority" defaultValue={task.priority}>
                {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABEL[p]}
                  </option>
                ))}
              </SelectField>
              <TextField label="Due date" name="dueDate" type="date" defaultValue={toDateInputValue(task.dueDate)} />
            </div>
            <SelectField label="Assignee" name="assigneeId" defaultValue={task.assignee?.id ?? ""}>
              <option value="">Nobody</option>
              {members.map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.name}
                </option>
              ))}
            </SelectField>
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              {canDelete ? (
                <Button variant="ghost" className="text-error hover:text-error" onClick={() => setDeleting(task)}>
                  Delete card
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button variant="secondary" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit">Save changes</Button>
              </div>
            </div>
          </form>
        ) : task ? (
          <ReadOnlyTask task={task} onClose={onClose} />
        ) : null}
        {task ? <TaskComments key={task.id} ids={{ ...ids, taskId: task.id }} canComment={canComment} /> : null}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete this card?"
        description={deleting ? `"${deleting.title}" will be deleted for everyone. This can't be undone.` : ""}
        confirmLabel="Delete card"
        pending={remove.isPending}
        onConfirm={handleDelete}
      />
    </>
  );
}

function ReadOnlyTask({ task, onClose }: { task: Task; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3">
        <dt className="caption-1 text-fg-subtle">Priority</dt>
        <dd>
          <PriorityBadge priority={task.priority} />
        </dd>
        <dt className="caption-1 text-fg-subtle">Due</dt>
        <dd className="body-6">{task.dueDate ? formatDueDate(task.dueDate) : "No due date"}</dd>
        <dt className="caption-1 text-fg-subtle">Assignee</dt>
        <dd className="body-6">{task.assignee?.name ?? "Nobody"}</dd>
      </dl>
      <p className="body-6 whitespace-pre-wrap text-fg-subtle">{task.description ?? "No description."}</p>
      <p className="caption-2 text-fg-subtle">You can view this board. Ask an admin if you need to make changes.</p>
      <div className="flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
