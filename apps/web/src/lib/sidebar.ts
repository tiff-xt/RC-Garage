"use client";

import { useSyncExternalStore } from "react";

/*
 * Whether the desktop sidebar is collapsed to a rail of icons. Remembered in
 * the browser, and mirrored onto <html> as `data-sidebar="rail"` so the
 * page and the chat dock can make room with the `--sidebar-w` CSS variable.
 */

const STORAGE_KEY = "rc-fleets:sidebar";
const listeners = new Set<() => void>();
let collapsed: boolean | null = null;

function read(): boolean {
  if (collapsed === null) {
    try {
      collapsed = localStorage.getItem(STORAGE_KEY) === "rail";
    } catch {
      collapsed = false;
    }
    apply(collapsed);
  }
  return collapsed;
}

function apply(rail: boolean) {
  if (rail) document.documentElement.dataset.sidebar = "rail";
  else delete document.documentElement.dataset.sidebar;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setSidebarCollapsed(rail: boolean) {
  collapsed = rail;
  apply(rail);
  try {
    localStorage.setItem(STORAGE_KEY, rail ? "rail" : "full");
  } catch {
    // The choice still holds for this visit.
  }
  for (const listener of listeners) listener();
}

/** True when the sidebar is collapsed. Always false on the server. */
export function useSidebarCollapsed(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
