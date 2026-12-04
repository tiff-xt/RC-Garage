"use client";

import { useSyncExternalStore } from "react";

/*
 * Small yes-or-no facts remembered in this browser, such as "the first
 * steps list has been finished" or "the back-up nudge was dismissed".
 * They only tidy the screen, so losing them does no harm: the worst case
 * is that a hint is shown once more.
 */

export type FlagName = "first-steps" | "backup-nudge";

const key = (name: FlagName) => `rc-fleets:flag:${name}`;
const listeners = new Set<() => void>();
const known = new Map<FlagName, boolean>();

function read(name: FlagName): boolean {
  const cached = known.get(name);
  if (cached !== undefined) return cached;
  let value = false;
  try {
    value = localStorage.getItem(key(name)) === "1";
  } catch {
    // Storage can be blocked. The hint is then simply shown.
  }
  known.set(name, value);
  return value;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Sets a flag for good. Call from event handlers and effects only. */
export function setFlag(name: FlagName): void {
  if (read(name)) return;
  known.set(name, true);
  try {
    localStorage.setItem(key(name), "1");
  } catch {
    // It still holds for this visit.
  }
  for (const listener of listeners) listener();
}

/**
 * Whether a flag is set. Reads as set on the server and on the first
 * paint, so a hint never flashes up for someone who has dismissed it.
 */
export function useFlag(name: FlagName): boolean {
  return useSyncExternalStore(
    subscribe,
    () => read(name),
    () => true,
  );
}
