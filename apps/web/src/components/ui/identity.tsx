import { initials } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ROLE_LABEL } from "@/lib/roles";
import type { Role } from "@/lib/types";

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden // the name is always written next to it; don't read it twice
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-action-subtle text-action",
        size === "md" ? "size-10 caption-3" : "size-8 caption-3",
      )}
    >
      {initials(name)}
    </span>
  );
}

const roleColors: Record<Role, string> = {
  OWNER: "bg-action-subtle text-action",
  ADMIN: "bg-success-subtle text-success",
  MEMBER: "bg-surface-selected text-fg",
  VIEWER: "bg-warning-subtle text-warning",
};

/** The role as a small label. Text, not only color, so it works for colorblind users. */
export function RoleBadge({ role }: { role: Role }) {
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 caption-4", roleColors[role])}>
      {ROLE_LABEL[role]}
    </span>
  );
}
