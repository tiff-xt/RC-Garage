"use client";

import { Button, buttonStyles } from "@rc-fleets/ui";
import { IconCloudUpload } from "@tabler/icons-react";
import Link from "next/link";
import { track } from "@/lib/analytics";
import { setFlag, useFlag } from "@/lib/flags";

/**
 * Asks a guest, once, to back their garage up to an account. It appears
 * when they have put in enough to lose, a second rig, and never again once
 * they answer either way. The steady guest note stays where it is.
 */
export function BackupNudge({ rigCount }: { rigCount: number }) {
  const answered = useFlag("backup-nudge");
  if (answered || rigCount < 2) return null;

  return (
    <aside
      aria-label="Back up your garage"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border border-control bg-surface p-4"
    >
      <IconCloudUpload aria-hidden className="size-6 shrink-0 text-secondary" />
      <p className="min-w-0 flex-1 basis-64">
        <span className="font-semibold">
          {rigCount} rigs in, and they only live in this browser.
        </span>{" "}
        <span className="text-fg-muted">
          A free account backs them up and opens them on any device. Your rigs
          move across when you sign up.
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          href="/signup"
          className={buttonStyles({ size: "sm" })}
          onClick={() => {
            setFlag("backup-nudge");
            track("Backup Nudge Clicked");
          }}
        >
          Create a free account
        </Link>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setFlag("backup-nudge");
            track("Backup Nudge Dismissed");
          }}
        >
          Not now
        </Button>
      </div>
    </aside>
  );
}
