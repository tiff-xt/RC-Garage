import type { Reminder, VehicleType } from "./schemas";

/*
 * Starter reminders for each kind of rig: the jobs most owners of that
 * kind of rig do on a schedule. They are offered as one-tap suggestions
 * on a rig's page and are ordinary reminders once added, so the person
 * can delete them or add their own with different numbers.
 *
 * The intervals are common rules of thumb from the hobby, not maker
 * service schedules. Keep them conservative and keep the list short:
 * three or four per kind of rig.
 */

export interface ReminderPreset {
  title: string;
  /** Due after this many packs or flights. */
  everyRuns?: number;
  /** Due after this many days. */
  everyDays?: number;
}

const surface: ReminderPreset[] = [
  { title: "Check screws and wheel nuts", everyRuns: 5 },
  { title: "Clean and oil bearings", everyRuns: 10 },
  { title: "Change diff oil", everyRuns: 15 },
  { title: "Change shock oil", everyRuns: 20 },
];

const presets: Record<VehicleType, ReminderPreset[]> = {
  car: surface,
  truck: surface,
  crawler: [
    { title: "Check screws and wheel nuts", everyRuns: 5 },
    { title: "Clean and oil bearings", everyRuns: 20 },
    { title: "Re-grease axle and transmission gears", everyDays: 90 },
    { title: "Change shock oil", everyDays: 180 },
  ],
  drone: [
    { title: "Check props for nicks and cracks", everyRuns: 5 },
    { title: "Check motor screws and frame bolts", everyRuns: 20 },
    { title: "Check antennas and battery strap", everyDays: 30 },
  ],
  plane: [
    { title: "Check control surfaces and hinges", everyRuns: 10 },
    { title: "Check prop and motor mount", everyRuns: 10 },
    { title: "Check servo and receiver leads", everyDays: 90 },
  ],
  helicopter: [
    { title: "Check blade grips and linkages", everyRuns: 10 },
    { title: "Check gear mesh or belt tension", everyRuns: 20 },
    { title: "Check bearings for play", everyDays: 90 },
  ],
  boat: [
    { title: "Grease the flex shaft", everyRuns: 3 },
    { title: "Check prop for dings", everyRuns: 5 },
    { title: "Check hull seals and hatch tape", everyRuns: 5 },
  ],
  other: [{ title: "General check-over", everyDays: 30 }],
};

/** How a preset's schedule reads: "every 15 packs" or "every 90 days". */
export function presetSchedule(preset: ReminderPreset): string {
  const parts = [
    preset.everyRuns ? `every ${String(preset.everyRuns)} packs` : "",
    preset.everyDays ? `every ${String(preset.everyDays)} days` : "",
  ].filter(Boolean);
  return parts.join(" or ");
}

/**
 * Starter reminders for a kind of rig, leaving out any the rig already
 * has by the same name.
 */
export function reminderPresets(
  type: VehicleType,
  existing: readonly Pick<Reminder, "title">[] = [],
): ReminderPreset[] {
  const have = new Set(
    existing.map((reminder) => reminder.title.trim().toLowerCase()),
  );
  return presets[type].filter(
    (preset) => !have.has(preset.title.toLowerCase()),
  );
}
