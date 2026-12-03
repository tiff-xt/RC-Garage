"use client";

import { useEffect } from "react";

/**
 * Registers the service worker that lets already-opened pages open with no
 * signal. Setting NEXT_PUBLIC_OFFLINE to "off" removes it again from
 * everyone's browser on their next visit, as a safety switch.
 */
export function OfflineSupport() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NEXT_PUBLIC_OFFLINE === "off") {
      void navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations)
          void registration.unregister();
      });
      return;
    }
    // Only on the built site: in development it would serve stale pages.
    if (process.env.NODE_ENV !== "production") return;
    void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  return null;
}
