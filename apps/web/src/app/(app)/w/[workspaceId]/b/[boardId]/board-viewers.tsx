"use client";

// The other people looking at this board right now, as overlapping initials.
import { initials } from "@/lib/format";
import { useMe } from "@/queries/auth";
import { useBoardViewers } from "@/queries/live-board";

// Up to this many circles. Past it, the last spot becomes "+N".
const MAX_CIRCLES = 4;

export function BoardViewers({ boardId }: { boardId: string }) {
  const { data: me } = useMe();
  const others = useBoardViewers(boardId).filter((v) => v.id !== me?.id);
  if (others.length === 0) return null;

  const shown = others.length > MAX_CIRCLES ? others.slice(0, MAX_CIRCLES - 1) : others;
  const rest = others.slice(shown.length);

  return (
    <ul aria-label="Also viewing this board" className="flex shrink-0 items-center -space-x-1">
      {shown.map((viewer) => (
        <Circle key={viewer.id} label={viewer.name} className="bg-action-subtle text-action">
          {initials(viewer.name)}
        </Circle>
      ))}
      {rest.length > 0 ? (
        <Circle label={rest.map((v) => v.name).join(", ")} className="bg-surface-selected text-fg">
          +{rest.length}
        </Circle>
      ) : null}
    </ul>
  );
}

/** One circle. The full name shows below it on hover or keyboard focus. */
function Circle({ label, className, children }: { label: string; className: string; children: React.ReactNode }) {
  return (
    <li
      // Focusable so keyboard users can read the name too; there's nothing to click.
      tabIndex={0}
      className="group relative rounded-full focus-visible:z-10"
    >
      <span
        aria-hidden
        className={`inline-flex size-8 items-center justify-center rounded-full caption-3 ring-2 ring-canvas ${className}`}
      >
        {children}
      </span>
      <span className="sr-only">{label}</span>
      <span
        aria-hidden
        className="pointer-events-none absolute top-full right-0 z-20 mt-2 w-max max-w-60 rounded-lg bg-fg px-2 py-1 caption-2 text-surface opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
      >
        {label}
      </span>
    </li>
  );
}
