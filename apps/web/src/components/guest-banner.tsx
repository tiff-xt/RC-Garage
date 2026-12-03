"use client";

import { IconDeviceMobile } from "@tabler/icons-react";
import Link from "next/link";
import { useSession } from "@/lib/session";

/**
 * Tells a guest where their data lives and what an account adds. It is the
 * steady, low-pressure signup prompt on every app screen, and disappears
 * once someone is signed in. On wide screens the sidebar carries the same
 * note, so this one is hidden there.
 */
export function GuestBanner() {
  const session = useSession();
  if (session.status !== "guest") return null;

  return (
    <aside
      aria-label="Guest mode"
      className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 lg:hidden"
    >
      <p className="flex items-start gap-2.5 rounded-control bg-surface-raised/70 px-3.5 py-2.5 text-[0.9375rem] sm:inline-flex sm:items-center sm:rounded-full sm:px-4">
        <IconDeviceMobile
          aria-hidden
          className="mt-0.5 size-5 shrink-0 text-fg-muted sm:mt-0"
        />
        <span>
          <span className="font-semibold">Guest mode.</span> Saved on this
          device only.{" "}
          <Link
            href="/signup"
            className="font-semibold text-secondary underline underline-offset-2"
          >
            Create an account
          </Link>{" "}
          to back it up.
        </span>
      </p>
    </aside>
  );
}
