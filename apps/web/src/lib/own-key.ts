"use client";

import { useSyncExternalStore } from "react";
import { ownKeySchema, type OwnKey } from "./ai-providers";

/*
 * A person's own AI key. It is kept in this browser only and is never
 * written to the database: it travels with each chat message to the chat
 * route, which uses it for that one reply and forgets it.
 */

// The "rc-garage" prefix is the app's earlier name. It is kept so that
// what people already have saved in their browser keeps working.
const STORAGE_KEY = "rc-garage:ai-key:v1";
const listeners = new Set<() => void>();
let cached: { raw: string | null; value: OwnKey | null } | undefined;

function read(): OwnKey | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked. Then there is simply no saved key.
  }
  if (cached?.raw === raw) return cached.value;
  let value: OwnKey | null = null;
  if (raw) {
    try {
      value = ownKeySchema.safeParse(JSON.parse(raw)).data ?? null;
    } catch {
      value = null;
    }
  }
  cached = { raw, value };
  return value;
}

function changed() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Keeps other open tabs in step.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function getOwnKey(): OwnKey | null {
  return typeof window === "undefined" ? null : read();
}

/** Saves the key in this browser. Returns false if the browser refused. */
export function saveOwnKey(key: OwnKey): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(key));
  } catch {
    return false;
  }
  changed();
  return true;
}

export function removeOwnKey(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored, so there is nothing to remove.
  }
  changed();
}

/** The saved key, or null. Null on the server and until the page is live. */
export function useOwnKey(): OwnKey | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
