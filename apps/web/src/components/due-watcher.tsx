"use client";

import { newlyDue, type DueJob } from "@rc-fleets/core";
import { toast } from "@rc-fleets/ui";
import { useEffect, useRef } from "react";
import { useAttention } from "@/lib/use-attention";
import { useGarage } from "@/lib/use-garage";

/** More than this at once and the toasts say how many instead of each one. */
const MAX_TOASTS = 3;

/**
 * Says so the moment a maintenance job comes due, such as right after the
 * run that tipped it over is logged, by hand or in chat. Jobs already due
 * when the garage loads are not announced: the garage page lists those.
 * Draws nothing.
 */
export function DueWatcher() {
  const ownerId = useGarage()?.ownerId;
  const attention = useAttention();
  const seen = useRef<{ ownerId: string; due: DueJob[] } | null>(null);

  useEffect(() => {
    if (!attention || !ownerId) return;
    const before = seen.current;
    seen.current = { ownerId, due: attention.due };
    // The first look at a garage, or a different person's, sets the baseline.
    if (before?.ownerId !== ownerId) return;
    const fresh = newlyDue(before.due, attention.due);
    if (fresh.length > MAX_TOASTS) {
      toast(`${fresh.length} maintenance jobs are now due.`);
      return;
    }
    for (const job of fresh) {
      toast(`${job.reminder.title} is now due on ${job.vehicle.name}.`);
    }
  }, [attention, ownerId]);

  return null;
}
