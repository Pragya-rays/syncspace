import { type ComponentProps, type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";

const controlClasses =
  "w-full rounded-lg border bg-surface px-3 py-2 body-3 text-fg placeholder:text-fg-faint " +
  "transition-colors duration-300 hover:border-border-strong " +
  "focus-visible:border-action focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action/25 " +
  "disabled:cursor-not-allowed disabled:bg-canvas disabled:text-fg-subtle";

type FieldShellProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** Shown at the right of the label, e.g. a "Forgot password?" link. */
  labelAside?: ReactNode;
  children: ReactNode;
};

function FieldShell({ id, label, hint, error, labelAside, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="title-4 text-fg">
          {label}
        </label>
        {labelAside}
      </div>
      {children}
      {error ? (
        <p id={`${id}-message`} className="caption-2 text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-message`} className="caption-2 text-fg-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type TextFieldProps = ComponentProps<"input"> & {
  label: string;
  hint?: string;
  error?: string;
  labelAside?: ReactNode;
};

export function TextField({ label, hint, error, labelAside, className, id: idProp, ...props }: TextFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} labelAside={labelAside}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-message` : undefined}
        className={cn(controlClasses, error ? "border-error" : "border-border", className)}
        {...props}
      />
    </FieldShell>
  );
}

type SelectFieldProps = ComponentProps<"select"> & { label: string; hint?: string; error?: string };

export function SelectField({ label, hint, error, className, id: idProp, ...props }: SelectFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-message` : undefined}
        className={cn(controlClasses, error ? "border-error" : "border-border", className)}
        {...props}
      />
    </FieldShell>
  );
}

type TextAreaFieldProps = ComponentProps<"textarea"> & { label: string; hint?: string; error?: string };

export function TextAreaField({ label, hint, error, className, id: idProp, ...props }: TextAreaFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-message` : undefined}
        className={cn(controlClasses, "min-h-24 resize-y", error ? "border-error" : "border-border", className)}
        {...props}
      />
    </FieldShell>
  );
}

/** An error for the whole form, not one field. */
export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-error-subtle px-3 py-2 body-6 text-error">
      {message}
    </p>
  );
}
