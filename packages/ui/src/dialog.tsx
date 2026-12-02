"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "./cn";

export interface DialogProps {
  open: boolean;
  /** Called when the person dismisses the dialog, including with Escape. */
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}

/**
 * Modal dialog built on the native `<dialog>` element, so the browser handles
 * the focus trap, Escape to close, and making the rest of the page inert.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  className,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className={cn(
        "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-card border border-border bg-surface p-6 text-fg shadow-card backdrop:bg-black/55",
        className,
      )}
    >
      {/* Content is only mounted while open, so forms inside start fresh. */}
      {open ? (
        <div className="flex flex-col gap-5">
          <h2
            id={titleId}
            className="font-display text-2xl leading-tight font-semibold tracking-wide uppercase"
          >
            {title}
          </h2>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
