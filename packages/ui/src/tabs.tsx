"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "./cn";

export interface TabItem<Id extends string> {
  id: Id;
  label: ReactNode;
}

export interface TabsProps<Id extends string> {
  /** Names the set of tabs for screen readers. */
  label: string;
  tabs: readonly TabItem<Id>[];
  active: Id;
  onChange: (id: Id) => void;
  /** Shared with TabPanel so each tab and its panel point at each other. */
  baseId: string;
  /** "sm" sits level with small buttons and filter controls. */
  size?: "sm" | "md";
  className?: string;
}

/**
 * A row of tabs. Left and right arrows move between them, as the tab
 * pattern expects, and only the active tab is in the tab order. Pair each
 * tab with a TabPanel given the same baseId and id.
 */
export function Tabs<Id extends string>({
  label,
  tabs,
  active,
  onChange,
  baseId,
  size = "md",
  className,
}: TabsProps<Id>) {
  const refs = useRef(new Map<Id, HTMLButtonElement>());

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex((tab) => tab.id === active);
    const last = tabs.length - 1;
    const next =
      event.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : -1;
    const tab = tabs[next];
    if (!tab) return;
    event.preventDefault();
    onChange(tab.id);
    refs.current.get(tab.id)?.focus();
  }

  return (
    // The key handler sits on the tablist, which is the pattern's own container.
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      className={cn(
        "inline-flex max-w-full gap-1 rounded-full bg-surface-raised p-1",
        className,
      )}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          ref={(node) => {
            if (node) refs.current.set(tab.id, node);
          }}
          type="button"
          role="tab"
          id={`${baseId}-tab-${tab.id}`}
          aria-selected={active === tab.id}
          aria-controls={`${baseId}-panel-${tab.id}`}
          tabIndex={active === tab.id ? 0 : -1}
          onClick={() => {
            onChange(tab.id);
          }}
          className={cn(
            "flex flex-1 items-center justify-center rounded-full font-semibold whitespace-nowrap text-fg-muted transition-colors hover:text-fg",
            size === "sm"
              ? "min-h-9 gap-1.5 px-3.5 text-sm"
              : "min-h-11 gap-2 px-5 text-[0.9375rem]",
            active === tab.id && "bg-surface text-fg shadow-card",
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** The content for one tab. Hidden, but kept mounted, while another is active. */
export function TabPanel({
  baseId,
  id,
  active,
  className,
  children,
}: {
  baseId: string;
  id: string;
  active: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${id}`}
      aria-labelledby={`${baseId}-tab-${id}`}
      hidden={!active}
      className={className}
    >
      {children}
    </div>
  );
}
