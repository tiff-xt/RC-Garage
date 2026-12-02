"use client";

import { buttonStyles } from "@rc-garage/ui";
import { IconLock, IconTool } from "@tabler/icons-react";
import Link from "next/link";
import { useSession } from "@/lib/session";

/**
 * The strip under the example conversation. Guests are told chat needs an
 * account. Signed-in people are told plainly that it is not switched on yet.
 */
export function ChatGate() {
  const session = useSession();

  if (session.status === "user") {
    return (
      <div className="flex items-center gap-2.5 border-t border-border bg-surface-raised/50 px-6 py-5">
        <IconTool aria-hidden className="size-5 shrink-0 text-fg-muted" />
        <p>
          <span className="font-semibold">Chat is not switched on yet.</span> It
          is being built. Everything else in your garage works now.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border bg-surface-raised/50 px-6 py-5">
      <p className="flex items-center gap-2.5 font-semibold">
        <IconLock aria-hidden className="size-5 text-fg-muted" />
        Chat needs an account
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href="/signup" className={buttonStyles()}>
          Create an account
        </Link>
        <Link href="/login" className={buttonStyles({ variant: "ghost" })}>
          Log in
        </Link>
      </div>
    </div>
  );
}
