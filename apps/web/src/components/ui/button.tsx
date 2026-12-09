import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg whitespace-nowrap " +
  "transition-[background-color,color,transform] duration-300 active:scale-98 " +
  "disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-action text-action-fg hover:bg-action-hover",
  secondary: "bg-surface text-fg border border-border hover:bg-surface-hover",
  ghost: "text-fg-subtle hover:bg-surface-hover hover:text-fg",
  danger: "bg-error text-action-fg hover:bg-error-hover",
};

const sizes: Record<Size, string> = {
  md: "button-md px-3 py-2",
  sm: "button-sm px-2 py-1",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size };

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  // A <button> inside a <form> submits it by default.
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

/** A real link, so Ctrl+click and middle-click work. */
export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}

/** `label` is required: it's what screen readers read. */
export function IconButton({ label, className, ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-lg text-fg-subtle",
        "transition-[background-color,color,transform] duration-300 hover:bg-surface-hover hover:text-fg active:scale-98",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
