"use client";

import { useSyncExternalStore } from "react";
import { getSupabase } from "./supabase";

export type Session =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "user"; userId: string; email: string };

const loading: Session = { status: "loading" };
const guest: Session = { status: "guest" };

class SessionStore {
  private snapshot: Session;
  private readonly listeners = new Set<() => void>();

  constructor() {
    const supabase = getSupabase();
    if (!supabase) {
      // No accounts configured: everyone is a guest.
      this.snapshot = guest;
      return;
    }
    this.snapshot = loading;
    // Fires once straight away with the stored session, then on every change.
    supabase.auth.onAuthStateChange((_event, session) => {
      const next: Session = session
        ? {
            status: "user",
            userId: session.user.id,
            email: session.user.email ?? "",
          }
        : guest;
      const current = this.snapshot;
      const unchanged =
        current.status === next.status &&
        (current.status !== "user" ||
          (next.status === "user" && current.userId === next.userId));
      if (unchanged) return;
      this.snapshot = next;
      for (const listener of this.listeners) listener();
    });
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): Session => this.snapshot;
}

let store: SessionStore | undefined;
const getStore = () => (store ??= new SessionStore());

const subscribe = (listener: () => void) => getStore().subscribe(listener);
const getSnapshot = () => getStore().getSnapshot();
const getServerSnapshot = () => loading;

/** Who is using the app: still checking, a guest, or a signed-in person. */
export function useSession(): Session {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
