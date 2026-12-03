"use client";

import { brand } from "@rc-fleets/core";
import { Button } from "@rc-fleets/ui";
import { useSyncExternalStore } from "react";
import { openFeedback } from "./feedback";

// The "rc-garage" prefix is the app's earlier name. It is kept so that
// what people already have saved in their browser keeps working.
const STORAGE_KEY = "rc-garage:feedback-prompt:v1";
/** Enough use to have an opinion. */
const ENTRIES_BEFORE_ASKING = 4;
const listeners = new Set<() => void>();

function answered(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    // If the answer cannot be remembered, do not keep asking.
    return true;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function settle() {
  try {
    localStorage.setItem(STORAGE_KEY, "done");
  } catch {
    // Nothing to do: the prompt is already hidden for this visit.
  }
  for (const listener of listeners) listener();
}

/**
 * Asks once for feedback, after a person has logged a few things. It goes
 * away for good when they answer or dismiss it.
 */
export function FeedbackPrompt({ entryCount }: { entryCount: number }) {
  const done = useSyncExternalStore(subscribe, answered, () => true);
  if (brand.stage !== "beta" || done || entryCount < ENTRIES_BEFORE_ASKING) {
    return null;
  }
  return (
    <aside
      aria-label="Feedback"
      className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-secondary/40 bg-surface px-4 py-2 text-sm"
    >
      <p>
        <span className="font-semibold">You have logged a few things now.</span>{" "}
        What is missing, or what got in your way?
      </p>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            settle();
            openFeedback("prompt");
          }}
        >
          Tell us
        </Button>
        <Button size="sm" variant="ghost" onClick={settle}>
          Not now
        </Button>
      </div>
    </aside>
  );
}
