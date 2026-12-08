import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A grey placeholder shaped like the content that is loading. Feels faster than a
 * spinner because the layout is already there and nothing jumps when data arrives.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-surface-selected", className)} />;
}

type EmptyStateProps = {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
};

/** Shown instead of an empty list: says what this place is for and how to start. */
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-xl bg-action-subtle text-action">
        {icon}
      </div>
      <div className="flex max-w-sm flex-col gap-1">
        <h2 className="title-2">{title}</h2>
        <p className="body-6 text-fg-subtle">{description}</p>
      </div>
      {action}
    </div>
  );
}

/** A full-panel error with a way out (retry, go back...). */
export function ErrorState({ title, description, action }: Omit<EmptyStateProps, "icon">) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 rounded-2xl bg-surface px-6 py-12 text-center"
    >
      <div className="flex max-w-sm flex-col gap-1">
        <h2 className="title-2">{title}</h2>
        <p className="body-6 text-fg-subtle">{description}</p>
      </div>
      {action}
    </div>
  );
}
