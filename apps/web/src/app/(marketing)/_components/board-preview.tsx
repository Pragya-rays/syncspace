// The hero picture: a board drawn in HTML instead of a screenshot, so it stays
// sharp at every size and follows the design tokens. The team and people are made up.
import { CheckCircleIcon } from "@phosphor-icons/react/ssr";
import { cn } from "@/lib/cn";

type Card = { title: string; priority: "Low" | "Medium" | "High"; due?: string; who: string; done?: boolean };

const COLUMNS: { name: string; cards: Card[] }[] = [
  {
    name: "Backlog",
    cards: [
      { title: "Collect feedback from the beta group", priority: "Medium", who: "AO" },
      { title: "Add dark mode to settings", priority: "Low", who: "JW" },
    ],
  },
  {
    name: "This sprint",
    cards: [
      { title: "Fix the typo in the invite screen", priority: "High", due: "Due 11 Dec", who: "PN" },
      { title: "Redesign the pricing table", priority: "Medium", due: "Due 17 Dec", who: "AO" },
    ],
  },
  {
    name: "In review",
    cards: [{ title: "Speed up board loading", priority: "High", due: "Due 9 Dec", who: "JW" }],
  },
  {
    name: "Shipped",
    cards: [
      { title: "Onboarding checklist", priority: "Medium", who: "PN", done: true },
      { title: "Export members as CSV", priority: "Low", who: "JW", done: true },
    ],
  },
];

const PRIORITY: Record<Card["priority"], string> = {
  Low: "bg-surface-selected text-fg-subtle",
  Medium: "bg-warning-subtle text-warning",
  High: "bg-error-subtle text-error",
};

const PEOPLE = [
  { initials: "PN", className: "bg-action-subtle text-action" },
  { initials: "JW", className: "bg-success-subtle text-success" },
  { initials: "AO", className: "bg-warning-subtle text-warning" },
];

function Initials({ who, className }: { who: string; className?: string }) {
  const person = PEOPLE.find((p) => p.initials === who);
  return (
    <span
      className={cn(
        "inline-flex size-6 items-center justify-center rounded-full caption-3",
        person?.className,
        className,
      )}
    >
      {who}
    </span>
  );
}

export function BoardPreview() {
  return (
    <div
      role="img"
      aria-label="A SyncSpace sprint board with four columns: Backlog, This sprint, In review and Shipped, each holding task cards with a priority, a due date and an assignee."
      className="w-full rounded-2xl border border-border bg-surface p-2 shadow-xl"
    >
      {/* outer rounded-2xl (16px) − 8px padding → inner rounded-lg (8px) */}
      <div className="flex flex-col rounded-lg bg-canvas">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-action-subtle caption-3 text-action">
              N
            </span>
            <span className="truncate title-4">Northwind product</span>
            <span className="hidden caption-2 text-fg-subtle sm:inline">/ Sprint board</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden gap-1 sm:flex">
              {PEOPLE.map((p) => (
                <Initials key={p.initials} who={p.initials} />
              ))}
            </div>
            <span className="rounded-full bg-success-subtle px-2 py-0.5 caption-4 text-success">Admin</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 px-4 pb-4 md:grid-cols-4">
          {COLUMNS.map((column, i) => (
            // Phones show the first two columns only: no sideways scrolling in the hero.
            <div key={column.name} className={cn("flex flex-col gap-2", i > 1 && "hidden md:flex")}>
              <div className="flex items-center justify-between px-1">
                <span className="caption-3 text-fg-subtle uppercase">{column.name}</span>
                <span className="caption-5 text-fg-subtle">{column.cards.length}</span>
              </div>
              {column.cards.map((card) => (
                <div key={card.title} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 text-left">
                  <span className={cn("body-5", card.done && "text-fg-subtle")}>{card.title}</span>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      {card.done ? (
                        <span className="inline-flex items-center gap-1 caption-4 text-success">
                          <CheckCircleIcon size={14} weight="fill" />
                          Done
                        </span>
                      ) : (
                        <span className={cn("rounded-full px-2 py-0.5 caption-4", PRIORITY[card.priority])}>
                          {card.priority}
                        </span>
                      )}
                      {card.due ? <span className="hidden truncate caption-5 text-fg-subtle lg:inline">{card.due}</span> : null}
                    </div>
                    <Initials who={card.who} />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
