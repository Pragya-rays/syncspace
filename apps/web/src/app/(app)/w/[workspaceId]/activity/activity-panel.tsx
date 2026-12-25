"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { Avatar } from "@/components/ui/identity";
import { formatDay, formatTime } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/roles";
import type { ActivityEntry } from "@/lib/types";
import { useActivity } from "@/queries/activity";
import { useBoards } from "@/queries/boards";
import { useWorkspaceId } from "@/queries/workspaces";

export function ActivityPanel() {
  const workspaceId = useWorkspaceId();
  const { data, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useActivity(workspaceId);
  const { data: boards } = useBoards(workspaceId);
  const boardNames = new Map(boards?.map((board) => [board.id, board.name]));

  return (
    <section aria-labelledby="activity-heading" className="flex flex-col gap-6">
      <h2 id="activity-heading" className="heading-6">
        Activity
      </h2>

      {isPending ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading activity">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      ) : isError ? (
        <ErrorState
          title="We couldn't load the activity"
          description="Check your connection and try again."
          action={<Button onClick={() => refetch()}>Try again</Button>}
        />
      ) : data.pages[0]!.activity.length === 0 ? (
        <p className="body-6 text-fg-subtle">Nothing has happened in this workspace yet.</p>
      ) : (
        <>
          {groupByDay(data.pages.flatMap((page) => page.activity)).map((group) => (
            <section key={group.day} className="flex flex-col gap-2">
              <h3 className="px-1 title-5 text-fg-subtle">{group.day}</h3>
              <ul className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
                {group.entries.map((entry) => (
                  <Row
                    key={entry.id}
                    entry={entry}
                    workspaceId={workspaceId}
                    boardName={entry.boardId ? boardNames.get(entry.boardId) : undefined}
                  />
                ))}
              </ul>
            </section>
          ))}
          {hasNextPage ? (
            <Button
              variant="secondary"
              className="self-center"
              disabled={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
            >
              {isFetchingNextPage ? "Loading…" : "Show older"}
            </Button>
          ) : null}
        </>
      )}
    </section>
  );
}

/** Consecutive entries from the same day, in order. The list is newest first already. */
function groupByDay(entries: ActivityEntry[]) {
  const groups: { day: string; entries: ActivityEntry[] }[] = [];
  for (const entry of entries) {
    const day = formatDay(entry.createdAt);
    if (groups.at(-1)?.day === day) groups.at(-1)!.entries.push(entry);
    else groups.push({ day, entries: [entry] });
  }
  return groups;
}

function Row({ entry, workspaceId, boardName }: { entry: ActivityEntry; workspaceId: string; boardName?: string }) {
  const what = describe(entry);
  if (!what) return null; // a kind this version of the app doesn't know yet
  // "created the board X" already names the board.
  const showBoard = entry.type !== "board.created" && entry.boardId && boardName;

  return (
    <li className="flex items-start gap-3 border-b border-border px-4 py-3 last:border-b-0">
      <Avatar name={entry.actor.name} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="body-6 break-words">
          <span className="body-5">{entry.actor.name}</span> {what}
        </p>
        <p className="caption-5 text-fg-subtle">
          {showBoard ? (
            <>
              <Link
                href={`/w/${workspaceId}/b/${entry.boardId}`}
                className="rounded-sm transition-colors duration-300 hover:text-fg hover:underline"
              >
                {boardName}
              </Link>
              {" · "}
            </>
          ) : null}
          <time dateTime={entry.createdAt}>{formatTime(entry.createdAt)}</time>
        </p>
      </div>
    </li>
  );
}

const quoted = (title: string) => <>&ldquo;{title}&rdquo;</>;

function describe(entry: ActivityEntry): ReactNode {
  switch (entry.type) {
    case "task.created":
      return <>added {quoted(entry.payload.taskTitle)} to {entry.payload.column}</>;
    case "task.moved":
      return (
        <>
          moved {quoted(entry.payload.taskTitle)} from {entry.payload.fromColumn} to {entry.payload.toColumn}
        </>
      );
    case "task.assigned":
      return (
        <>
          assigned {quoted(entry.payload.taskTitle)} to{" "}
          {entry.payload.assigneeId === entry.actor.id ? "themselves" : entry.payload.assigneeName}
        </>
      );
    case "task.commented":
      return <>commented on {quoted(entry.payload.taskTitle)}</>;
    case "task.deleted":
      return <>deleted {quoted(entry.payload.taskTitle)}</>;
    case "board.created":
      return <>created the board {entry.payload.boardName}</>;
    case "member.joined":
      return <>joined as {ROLE_LABEL[entry.payload.role]}</>;
    default:
      return null;
  }
}
