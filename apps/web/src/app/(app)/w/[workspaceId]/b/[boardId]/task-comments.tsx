"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
import { FormError, TextAreaField } from "@/components/ui/field";
import { Avatar } from "@/components/ui/identity";
import { getErrorMessage } from "@/lib/errors";
import { formatTimeAgo } from "@/lib/format";
import type { Comment } from "@/lib/types";
import { useAddComment, useComments } from "@/queries/comments";

type Ids = { workspaceId: string; boardId: string; taskId: string };

export function TaskComments({ ids, canComment }: { ids: Ids; canComment: boolean }) {
  const { data, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useComments(ids);
  const comments = data?.pages.flatMap((page) => page.comments) ?? [];

  return (
    <section aria-labelledby="comments-heading" className="flex flex-col gap-4 border-t border-border pt-6">
      <h3 id="comments-heading" className="title-3">
        Comments
      </h3>

      {canComment ? <CommentForm ids={ids} /> : null}

      {isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading comments">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : isError ? (
        <div className="flex items-center justify-between gap-4">
          <p className="caption-2 text-error">Couldn&apos;t load comments.</p>
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : comments.length === 0 ? (
        <p className="caption-2 text-fg-subtle">No comments yet.</p>
      ) : (
        <ul aria-labelledby="comments-heading" className="flex flex-col gap-4">
          {comments.map((comment) => (
            <CommentRow key={comment.id} comment={comment} />
          ))}
        </ul>
      )}

      {hasNextPage ? (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {isFetchingNextPage ? "Loading…" : "Show older"}
        </Button>
      ) : null}
    </section>
  );
}

function CommentForm({ ids }: { ids: Ids }) {
  const add = useAddComment(ids);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get("body")).trim();
    if (!body || add.isPending) return;
    add.mutate(body, { onSuccess: () => form.reset() });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <TextAreaField
        label="Add a comment"
        name="body"
        required
        maxLength={2000}
        readOnly={add.isPending}
        className="min-h-16!"
      />
      {/* Not a toast: those appear behind an open dialog. */}
      <FormError message={add.isError ? `Your comment wasn't added. ${getErrorMessage(add.error)}` : undefined} />
      <Button type="submit" size="sm" className="self-end px-3" disabled={add.isPending}>
        {add.isPending ? "Adding…" : "Comment"}
      </Button>
    </form>
  );
}

function CommentRow({ comment }: { comment: Comment }) {
  return (
    <li className="flex items-start gap-3">
      <Avatar name={comment.author.name} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="min-w-0 body-5 break-words">{comment.author.name}</span>
          <time dateTime={comment.createdAt} className="caption-5 text-fg-subtle">
            {formatTimeAgo(comment.createdAt)}
          </time>
        </p>
        <p className="body-6 break-words whitespace-pre-wrap">{comment.body}</p>
      </div>
    </li>
  );
}
