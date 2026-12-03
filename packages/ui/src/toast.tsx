"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { cn } from "./cn";

/*
 * Toasts: short messages that appear at the top of the screen and clear
 * themselves, for confirming something that just worked.
 *
 * Call toast("Saved.") from anywhere. One <Toaster /> near the root of the
 * app shows them. Use them for results the person can also see on the page.
 * Anything they must act on, such as a form error, belongs next to the thing
 * that caused it, where it stays until dealt with.
 */

export type ToastTone = "success" | "info" | "error";

export interface ToastOptions {
  tone?: ToastTone;
  /** Milliseconds on screen. Errors stay until dismissed unless this is set. */
  duration?: number;
}

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  /** Null means it stays until dismissed. */
  duration: number | null;
}

const MAX_SHOWN = 3;
const DEFAULT_DURATION = 5000;

let items: readonly ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit(next: readonly ToastItem[]): void {
  items = next;
  for (const listener of listeners) listener();
}

/** Shows a toast. Returns its id, which dismissToast accepts. */
export function toast(message: string, options: ToastOptions = {}): number {
  const tone = options.tone ?? "success";
  const item: ToastItem = {
    id: nextId++,
    message,
    tone,
    duration: options.duration ?? (tone === "error" ? null : DEFAULT_DURATION),
  };
  // The newest few are kept, so a burst of actions cannot fill the screen.
  emit([...items, item].slice(-MAX_SHOWN));
  return item.id;
}

export function dismissToast(id: number): void {
  emit(items.filter((item) => item.id !== id));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getItems = () => items;
const noItems: readonly ToastItem[] = [];
const getServerItems = () => noItems;

const paths: Record<ToastTone, string> = {
  success: "M5 12.5l4.5 4.5L19 7.5",
  info: "M12 11v6M12 7.5v.01",
  error: "M12 8v5M12 16.5v.01",
};

function ToastCard({ item }: { item: ToastItem }) {
  const timer = useRef<number | undefined>(undefined);

  function start() {
    if (item.duration === null) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      dismissToast(item.id);
    }, item.duration);
  }
  function pause() {
    window.clearTimeout(timer.current);
  }

  useEffect(() => {
    start();
    return pause;
    // The timer belongs to this toast for its whole life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    // Hovering or tabbing into a toast holds it, so there is time to read
    // it or reach its button.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      onMouseEnter={pause}
      onMouseLeave={start}
      onFocus={pause}
      onBlur={start}
      className={cn(
        "pointer-events-auto flex w-full max-w-md animate-pop-in bg-surface-raised items-center gap-3 rounded-control border py-1.5 pr-1.5 pl-4 shadow-card",
        item.tone === "error" ? "border-danger-text" : "border-border-strong",
      )}
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn(
          "size-6 shrink-0 rounded-full p-0.5",
          item.tone === "error"
            ? "text-danger-text"
            : "bg-secondary text-on-secondary",
        )}
      >
        <path d={paths[item.tone]} />
      </svg>
      <p className="min-w-0 flex-1 py-2 font-medium break-words">
        {item.tone === "error" ? (
          <span className="sr-only">Error: </span>
        ) : null}
        {item.message}
      </p>
      <button
        type="button"
        aria-label={`Dismiss: ${item.message}`}
        onClick={() => {
          dismissToast(item.id);
        }}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-surface-raised hover:text-fg"
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="size-5"
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}

/**
 * Shows the toasts. Mount it once, near the root. The live region is always
 * in the page, so screen readers announce each message as it arrives.
 */
export function Toaster({ className }: { className?: string }) {
  const shown = useSyncExternalStore(subscribe, getItems, getServerItems);

  return (
    <div
      role="region"
      aria-label="Notifications"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-3",
        className,
      )}
    >
      <div
        role="status"
        aria-live="polite"
        className="flex w-full max-w-md flex-col items-center gap-2"
      >
        {shown.map((item) => (
          <ToastCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
