"use client";

import { XIcon } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { IconButton } from "./button";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
};

/**
 * Built on the browser's own <dialog> element. showModal() gives us for free:
 * - focus moves into the dialog and stays inside it (focus trap)
 * - Escape closes it
 * - the rest of the page becomes inert (can't be clicked or tabbed to)
 * - it renders on top of everything (the "top layer"), no z-index fights
 */
export function Modal({ open, onClose, title, description, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId(); // unique per dialog, even with several on one page

  // React state says open/closed; the <dialog> needs to be told imperatively.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      // Escape or dialog.close() fire "close": keep React state in sync.
      onClose={onClose}
      // A click on the dim backdrop lands on the <dialog> element itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-labelledby={titleId}
      // Lenis (smooth scrolling) must not hijack scrolling inside the dialog.
      data-lenis-prevent
      className="m-auto w-[calc(100%-32px)] max-w-md overscroll-contain rounded-2xl bg-surface p-0 text-fg shadow-xl"
    >
      {open ? (
        <div className="flex flex-col gap-6 p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 id={titleId} className="heading-6">
                {title}
              </h2>
              {description ? <p className="body-6 text-fg-subtle">{description}</p> : null}
            </div>
            <IconButton label="Close" onClick={onClose} className="-m-2">
              <XIcon size={20} aria-hidden />
            </IconButton>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
