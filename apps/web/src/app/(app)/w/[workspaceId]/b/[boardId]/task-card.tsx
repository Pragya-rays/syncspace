"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarBlankIcon, DotsSixVerticalIcon, TextAlignLeftIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatDueDate, initials, isOverdue } from "@/lib/format";
import type { Priority, Task } from "@/lib/types";

export const PRIORITY_LABEL: Record<Priority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

// Always text + color, never color alone: readable for colorblind users too.
const PRIORITY_CLASSES: Record<Priority, string> = {
  LOW: "bg-surface-selected text-fg-subtle",
  MEDIUM: "bg-warning-subtle text-warning",
  HIGH: "bg-error-subtle text-error",
  URGENT: "bg-error text-action-fg",
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 caption-4", PRIORITY_CLASSES[priority])}>
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

// No drag logic here, so the drag overlay can reuse it.
export function TaskCardView({
  task,
  onOpen,
  handle,
  lifted = false,
}: {
  task: Task;
  onOpen?: () => void;
  handle?: ReactNode;
  /** True for the copy in the drag overlay. */
  lifted?: boolean;
}) {
  const overdue = task.dueDate ? isOverdue(task.dueDate) : false;
  // Medium is the default, so only a priority someone chose gets a badge.
  const showPriority = task.priority !== "MEDIUM";
  const hasMeta = showPriority || task.dueDate || task.description || task.assignee;
  return (
    <div
      className={cn(
        "group relative flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 text-left",
        "transition-[border-color,box-shadow] duration-300 hover:border-border-strong",
        lifted && "rotate-2 border-border-strong shadow-xl",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        {/* The button's ::after covers the card, so a click anywhere opens it. */}
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 rounded-sm text-left body-5 break-words after:absolute after:inset-0 after:rounded-lg"
        >
          {task.title}
        </button>
        {/* relative z-10: above the stretched button, so the handle stays grabbable. */}
        {handle ? <div className="relative z-10 -mt-1 -mr-1 shrink-0">{handle}</div> : null}
      </div>

      {hasMeta ? (
        <div className="flex flex-wrap items-center gap-2">
          {showPriority ? <PriorityBadge priority={task.priority} /> : null}
          {task.dueDate ? (
            <span className={cn("inline-flex items-center gap-1 caption-4", overdue ? "text-error" : "text-fg-subtle")}>
              <CalendarBlankIcon size={14} aria-hidden />
              <span>
                {overdue ? <span className="sr-only">Overdue, due </span> : <span className="sr-only">Due </span>}
                {formatDueDate(task.dueDate)}
              </span>
            </span>
          ) : null}
          {task.description ? (
            <TextAlignLeftIcon size={14} className="text-fg-subtle" aria-label="Has a description" />
          ) : null}
          {task.assignee ? (
            <span
              title={task.assignee.name}
              className="ml-auto inline-flex size-6 items-center justify-center rounded-full bg-action-subtle caption-3 text-action"
            >
              <span aria-hidden>{initials(task.assignee.name)}</span>
              <span className="sr-only">Assigned to {task.assignee.name}</span>
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// Pointer drags start anywhere on the card; keyboard drags only from the handle,
// so they don't clash with Enter opening the card.
export function SortableTaskCard({
  task,
  canDrag,
  onOpen,
}: {
  task: Task;
  canDrag: boolean;
  onOpen: () => void;
}) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: "task" },
    disabled: !canDrag,
  });
  // Keyboard listener goes on the handle, pointer listeners on the whole card.
  const { onKeyDown, ...pointerListeners } = (listeners ?? {}) as Record<string, (event: unknown) => void>;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(isDragging && "opacity-40")}
      {...(canDrag ? pointerListeners : {})}
    >
      <TaskCardView
        task={task}
        onOpen={onOpen}
        handle={
          canDrag ? (
            <button
              ref={setActivatorNodeRef}
              {...attributes}
              onKeyDown={onKeyDown}
              aria-label={`Move ${task.title}`}
              className="flex size-8 cursor-grab items-center justify-center rounded-md text-fg-faint transition-colors duration-300 hover:bg-surface-hover hover:text-fg active:cursor-grabbing"
            >
              <DotsSixVerticalIcon size={16} weight="bold" aria-hidden />
            </button>
          ) : null
        }
      />
    </li>
  );
}
