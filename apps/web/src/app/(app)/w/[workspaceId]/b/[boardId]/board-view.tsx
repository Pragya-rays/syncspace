"use client";

import {
  type Announcements,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  closestCorners,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, horizontalListSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { CaretLeftIcon, PlusIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button, ButtonLink } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { getErrorMessage, getStatus } from "@/lib/errors";
import { can } from "@/lib/roles";
import type { BoardDetail, Task, WorkspaceDetail } from "@/lib/types";
import { useBoard, useCreateColumn, useMoveColumn, useMoveTask } from "@/queries/board";
import { useLiveBoard } from "@/queries/live-board";
import { useMembers } from "@/queries/members";
import { useCurrentWorkspace } from "@/queries/workspaces";
import { ColumnOverlay, SortableColumn } from "./board-column";
import { BoardViewers } from "./board-viewers";
import { TaskCardView } from "./task-card";
import { TaskDialog } from "./task-dialog";

type Ids = { workspaceId: string; boardId: string };

export function BoardView(ids: Ids) {
  const { data: workspace } = useCurrentWorkspace();
  const { data: board, isPending, error, refetch } = useBoard(ids);

  if (isPending || !workspace) return <BoardSkeleton />;
  if (error) {
    return getStatus(error) === 404 ? (
      <ErrorState
        title="Board not found"
        description="It may have been deleted."
        action={<ButtonLink href={`/w/${ids.workspaceId}`}>Back to boards</ButtonLink>}
      />
    ) : (
      <ErrorState
        title="We couldn't load this board"
        description="Check your connection and try again."
        action={<Button onClick={() => refetch()}>Try again</Button>}
      />
    );
  }
  return <Board ids={ids} board={board} workspace={workspace} />;
}

// During a drag we reorder a local draft of ids and send one request on drop.
// The optimistic update then lands in the cache and the draft is dropped.

type Draft = { columnOrder: string[]; tasksByColumn: Record<string, string[]> };

function draftFrom(board: BoardDetail): Draft {
  return {
    columnOrder: board.columns.map((c) => c.id),
    tasksByColumn: Object.fromEntries(board.columns.map((c) => [c.id, c.tasks.map((t) => t.id)])),
  };
}

// `id` can be a card id or a column id.
function columnOf(id: string, draft: Draft): string | undefined {
  if (id in draft.tasksByColumn) return id;
  return draft.columnOrder.find((columnId) => draft.tasksByColumn[columnId]!.includes(id));
}

// A dragged column only collides with other columns; cards use closest corners.
const collisionDetection: CollisionDetection = (args) => {
  if (args.active.data.current?.type === "column") {
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter((c) => c.data.current?.type === "column"),
    });
  }
  return closestCorners(args);
};

function Board({ ids, board, workspace }: { ids: Ids; board: BoardDetail; workspace: WorkspaceDetail }) {
  const permissions = {
    canManageColumns: can(workspace, "column:manage"),
    canCreateTasks: can(workspace, "task:create"),
    canMoveTasks: can(workspace, "task:update"),
  };
  const moveTask = useMoveTask(ids);
  const moveColumn = useMoveColumn(ids);
  const members = useMembers(ids.workspaceId);

  const tasksById = useMemo(
    () => new Map(board.columns.flatMap((c) => c.tasks).map((t) => [t.id, t] as const)),
    [board],
  );
  const columnsById = useMemo(() => new Map(board.columns.map((c) => [c.id, c] as const)), [board]);
  const serverOrder = useMemo(() => draftFrom(board), [board]);

  const [draft, setDraft] = useState<Draft | null>(null);
  const [active, setActive] = useState<{ id: string; type: "task" | "column" } | null>(null);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);

  // Other people's changes show up here; while dragging they wait until the drop.
  useLiveBoard(ids, active !== null);

  // Fresh server data replaces the draft unless a drag is in progress.
  useEffect(() => {
    if (!active) setDraft(null);
    // Not on `active`: clearing on drop flickers a frame before the optimistic update lands.
  }, [board]);

  const view = draft ?? serverOrder;

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragStart({ active }: DragStartEvent) {
    setActive({ id: String(active.id), type: active.data.current?.type });
    setDraft(serverOrder);
  }

  // Only cross-column moves; SortableContext handles reordering within a column.
  function handleDragOver({ active, over }: DragOverEvent) {
    if (!over || active.data.current?.type !== "task") return;
    const activeId = String(active.id);
    const overId = String(over.id);
    setDraft((current) => {
      if (!current) return current;
      const from = columnOf(activeId, current);
      const to = columnOf(overId, current);
      if (!from || !to || from === to) return current;

      const target = [...current.tasksByColumn[to]!];
      let index = target.indexOf(overId);
      if (index === -1) {
        index = target.length; // over the column itself (e.g. an empty one): at the end
      } else {
        // Over a card: before it, or after it if we're past its middle.
        const dragged = active.rect.current.translated;
        if (dragged && dragged.top > over.rect.top + over.rect.height / 2) index += 1;
      }
      target.splice(index, 0, activeId);
      return {
        ...current,
        tasksByColumn: {
          ...current.tasksByColumn,
          [from]: current.tasksByColumn[from]!.filter((id) => id !== activeId),
          [to]: target,
        },
      };
    });
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActive(null);
    if (!draft || !over) {
      setDraft(null);
      return;
    }
    const activeId = String(active.id);
    const overId = String(over.id);

    if (active.data.current?.type === "column") {
      const from = draft.columnOrder.indexOf(activeId);
      const to = draft.columnOrder.indexOf(overId);
      if (from === -1 || to === -1 || from === to) {
        setDraft(null);
        return;
      }
      const columnOrder = arrayMove(draft.columnOrder, from, to);
      setDraft({ ...draft, columnOrder });
      moveColumn.mutate(
        { columnId: activeId, afterId: columnOrder[to - 1] ?? null },
        { onError: (error) => toast.error(`The column went back to where it was. ${getErrorMessage(error)}`) },
      );
      return;
    }

    const columnId = columnOf(activeId, draft);
    if (!columnId) {
      setDraft(null);
      return;
    }
    let list = draft.tasksByColumn[columnId]!;
    const overIndex = list.indexOf(overId);
    if (overIndex !== -1) list = arrayMove(list, list.indexOf(activeId), overIndex);
    const afterId = list[list.indexOf(activeId) - 1] ?? null;

    // Skip the request if the card ended up where it started.
    const startColumn = columnOf(activeId, serverOrder)!;
    const startList = serverOrder.tasksByColumn[startColumn]!;
    const startAfterId = startList[startList.indexOf(activeId) - 1] ?? null;
    if (startColumn === columnId && startAfterId === afterId) {
      setDraft(null);
      return;
    }

    setDraft({ ...draft, tasksByColumn: { ...draft.tasksByColumn, [columnId]: list } });
    moveTask.mutate(
      { taskId: activeId, columnId, afterId },
      { onError: (error) => toast.error(`The card went back to where it was. ${getErrorMessage(error)}`) },
    );
  }

  // dnd-kit's default announcements read out raw ids; use titles and column names.
  const label = (id: string | number) =>
    tasksById.get(String(id))?.title ?? `column ${columnsById.get(String(id))?.name ?? ""}`;
  const where = (id: string) => {
    const columnId = draft ? columnOf(id, draft) : undefined;
    if (!draft || !columnId) return "";
    const list = draft.tasksByColumn[columnId]!;
    return list.includes(id)
      ? ` in ${columnsById.get(columnId)?.name}, position ${list.indexOf(id) + 1} of ${list.length}`
      : "";
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${label(active.id)}.`,
    onDragOver: ({ active }) => `${label(active.id)} is now${where(String(active.id))}.`,
    onDragEnd: ({ active, over }) =>
      over ? `${label(active.id)} was dropped${where(String(active.id))}.` : `${label(active.id)} was dropped.`,
    onDragCancel: ({ active }) => `Moving ${label(active.id)} was cancelled. It's back where it started.`,
  };

  const openTask = openTaskId ? tasksById.get(openTaskId) : undefined;
  const activeTask = active?.type === "task" ? tasksById.get(active.id) : undefined;
  const activeColumn = active?.type === "column" ? columnsById.get(active.id) : undefined;
  const tasksIn = (columnId: string): Task[] =>
    (view.tasksByColumn[columnId] ?? []).map((id) => tasksById.get(id)).filter((t): t is Task => t !== undefined);

  return (
    <section aria-labelledby="board-title" className="flex flex-col gap-6" data-board>
      <div className="flex flex-col gap-2">
        <Link
          href={`/w/${ids.workspaceId}`}
          className="inline-flex w-fit items-center gap-1 rounded-sm caption-1 text-fg-subtle transition-colors duration-300 hover:text-fg"
        >
          <CaretLeftIcon size={14} aria-hidden />
          All boards
        </Link>
        <div className="flex items-center justify-between gap-4">
          <h2 id="board-title" className="heading-5 min-w-0 break-words">
            {board.name}
          </h2>
          <BoardViewers boardId={ids.boardId} />
        </div>
        {!permissions.canMoveTasks ? (
          <p className="caption-2 text-fg-subtle">You can view this board. Only members and above can change it.</p>
        ) : null}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActive(null);
          setDraft(null);
        }}
        accessibility={{ announcements }}
      >
        {/* data-lenis-prevent: let the browser scroll this strip, not Lenis. */}
        <div className="-mx-4 overflow-x-auto px-4 pb-4 md:-mx-10 md:px-10" data-lenis-prevent>
          <div className="flex items-start gap-4">
            <SortableContext items={view.columnOrder} strategy={horizontalListSortingStrategy}>
              {view.columnOrder.map((columnId) => {
                const column = columnsById.get(columnId);
                return column ? (
                  <SortableColumn
                    key={columnId}
                    ids={ids}
                    column={column}
                    tasks={tasksIn(columnId)}
                    permissions={permissions}
                    onOpenTask={setOpenTaskId}
                  />
                ) : null;
              })}
            </SortableContext>
            {permissions.canManageColumns ? (
              <AddColumn ids={ids} first={view.columnOrder.length === 0} />
            ) : null}
          </div>
        </div>

        {/* Outside the scrolling strip so the dragged copy isn't clipped. */}
        <DragOverlay>
          {activeTask ? <TaskCardView task={activeTask} lifted /> : null}
          {activeColumn ? <ColumnOverlay column={activeColumn} tasks={tasksIn(activeColumn.id)} /> : null}
        </DragOverlay>
      </DndContext>

      <TaskDialog
        ids={ids}
        task={openTask}
        columnName={openTask ? (columnsById.get(openTask.columnId)?.name ?? "") : ""}
        members={members.data ?? []}
        canEdit={permissions.canMoveTasks}
        canDelete={can(workspace, "task:delete")}
        canComment={can(workspace, "comment:create")}
        onClose={() => setOpenTaskId(null)}
      />
    </section>
  );
}

function AddColumn({ ids, first }: { ids: Ids; first: boolean }) {
  const [open, setOpen] = useState(first);
  const create = useCreateColumn(ids);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    if (!name) return;
    create.mutate(name, {
      onSuccess: () => setOpen(false),
      onError: (error) => toast.error(`Couldn't add the column. ${getErrorMessage(error)}`),
    });
  }

  if (!open) {
    return (
      <Button variant="secondary" className="w-72 shrink-0 justify-start" onClick={() => setOpen(true)}>
        <PlusIcon size={16} aria-hidden />
        Add column
      </Button>
    );
  }
  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className="flex w-72 shrink-0 flex-col gap-2 rounded-2xl bg-surface-selected p-2"
    >
      <input
        name="name"
        autoFocus
        required
        maxLength={40}
        aria-label="Column name"
        placeholder={first ? "Name your first column, e.g. To do" : "Column name"}
        autoComplete="off"
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 body-6 placeholder:text-fg-faint focus-visible:border-action focus-visible:outline-none"
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" className="px-3 py-1" disabled={create.isPending}>
          {create.isPending ? "Adding…" : "Add column"}
        </Button>
        <Button variant="ghost" size="sm" className="px-3 py-1" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading board">
      <Skeleton className="h-8 w-48" />
      <div className="flex gap-4 overflow-hidden">
        {[3, 2, 1].map((cards, i) => (
          <div key={i} className="flex w-72 shrink-0 flex-col gap-2 rounded-2xl bg-surface-selected p-2">
            <Skeleton className="m-2 h-5 w-24" />
            {Array.from({ length: cards }, (_, j) => (
              <Skeleton key={j} className="h-20 rounded-lg bg-surface" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
