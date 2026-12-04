import { localDay } from "./batteries";
import type { Reminder, VehicleEvent, VehicleType } from "./schemas";

/*
 * Runs and maintenance reminders. A run is a history entry of type "run"
 * whose `after` holds the number of packs as text, so a rig's run count is
 * always worked out from its history and can never drift from it.
 */

const flyingTypes = new Set<VehicleType>(["drone", "plane", "helicopter"]);

/** How many packs one entry stands for. Zero for anything that is not a run. */
export function packsIn(event: Pick<VehicleEvent, "type" | "after">): number {
  if (event.type !== "run") return 0;
  const packs = Number.parseInt(event.after ?? "", 10);
  return Number.isFinite(packs) && packs > 0 ? packs : 0;
}

/** Total packs run, optionally only those after a moment in time. */
export function countPacks(
  events: readonly Pick<VehicleEvent, "type" | "after" | "occurredAt">[],
  since?: string,
): number {
  let total = 0;
  for (const event of events) {
    if (since !== undefined && event.occurredAt <= since) continue;
    total += packsIn(event);
  }
  return total;
}

/** The history line for a run: "Ran 2 packs", or "Flew 1 pack" for aircraft. */
export function runSummary(type: VehicleType, packs: number): string {
  const verb = flyingTypes.has(type) ? "Flew" : "Ran";
  return `${verb} ${packs} ${packs === 1 ? "pack" : "packs"}`;
}

export interface ReminderStatus {
  packsSince: number;
  daysSince: number;
  /** Enough runs or days have passed, and it has not been put off. */
  due: boolean;
  /** It would be due, but has been put off until a later day. */
  snoozed: boolean;
  /** Within a fifth of an interval of being due. */
  soon: boolean;
  /** Plain progress, such as "12 of 15 packs, 40 of 90 days". */
  progress: string;
}

const dayMs = 86_400_000;

/**
 * True while something has been put off: until the morning of the day it
 * was put off to, where the person is.
 */
export function isSnoozed(
  item: { snoozedUntil: string | null },
  now: Date,
): boolean {
  return (
    item.snoozedUntil !== null &&
    item.snoozedUntil > localDay(now.toISOString())
  );
}

/** Where a reminder stands, from the rig's history and the current time. */
export function reminderStatus(
  reminder: Reminder,
  events: readonly Pick<VehicleEvent, "type" | "after" | "occurredAt">[],
  now: Date,
): ReminderStatus {
  const packsSince = countPacks(events, reminder.lastDoneAt);
  const daysSince = Math.max(
    0,
    Math.floor((now.getTime() - Date.parse(reminder.lastDoneAt)) / dayMs),
  );
  const parts: string[] = [];
  let due = false;
  let soon = false;
  if (reminder.everyRuns !== null) {
    parts.push(`${packsSince} of ${reminder.everyRuns} packs`);
    due ||= packsSince >= reminder.everyRuns;
    soon ||= packsSince >= reminder.everyRuns * 0.8;
  }
  if (reminder.everyDays !== null) {
    parts.push(`${daysSince} of ${reminder.everyDays} days`);
    due ||= daysSince >= reminder.everyDays;
    soon ||= daysSince >= reminder.everyDays * 0.8;
  }
  // Put off by the person: it waits, however many runs go by meanwhile.
  const snoozed = due && isSnoozed(reminder, now);
  return {
    packsSince,
    daysSince,
    due: due && !snoozed,
    snoozed,
    soon: soon && !due,
    progress: parts.join(", "),
  };
}

/** How many of a rig's reminders are due right now. */
export function dueReminderCount(
  reminders: readonly Reminder[],
  events: readonly Pick<VehicleEvent, "type" | "after" | "occurredAt">[],
  now: Date,
): number {
  return reminders.filter((r) => reminderStatus(r, events, now).due).length;
}
