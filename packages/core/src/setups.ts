import type { VehicleType } from "./schemas";

/*
 * Setups: comparing saved specs with current ones, and the spec names worth
 * suggesting for each kind of rig.
 */

export interface SpecDifference {
  name: string;
  /** The value in the saved setup, or null if the setup does not have it. */
  saved: string | null;
  /** The value on the rig now, or null if the rig does not have it. */
  current: string | null;
}

/** What differs between a saved setup and the rig as it stands, by name. */
export function diffSpecs(
  saved: Readonly<Record<string, string>>,
  current: Readonly<Record<string, string>>,
): SpecDifference[] {
  const names = new Set([...Object.keys(saved), ...Object.keys(current)]);
  return [...names]
    .sort((a, b) => a.localeCompare(b))
    .flatMap((name) => {
      const before = saved[name] ?? null;
      const now = current[name] ?? null;
      return before === now ? [] : [{ name, saved: before, current: now }];
    });
}

const ground = [
  "Pinion",
  "Spur",
  "Front shock oil",
  "Rear shock oil",
  "Front diff oil",
  "Center diff oil",
  "Rear diff oil",
  "Ride height",
  "Camber",
  "Tires",
  "Battery",
];

/** Spec names people commonly track, by kind of rig. */
export const specTemplates: Record<VehicleType, readonly string[]> = {
  car: ground,
  truck: ground,
  crawler: [
    "Pinion",
    "Spur",
    "Shock oil",
    "Tires",
    "Tire foams",
    "Wheel weight",
    "Wheelbase",
    "Battery",
  ],
  drone: [
    "Props",
    "Battery",
    "Firmware",
    "Rates",
    "PID profile",
    "VTX channel",
    "VTX power",
    "All-up weight",
  ],
  plane: [
    "Prop",
    "Battery",
    "Wingspan",
    "Center of gravity",
    "Control throws",
    "Expo",
    "All-up weight",
  ],
  helicopter: [
    "Main blades",
    "Tail blades",
    "Head speed",
    "Pinion",
    "Governor",
    "Battery",
  ],
  boat: ["Prop", "Battery", "Strut angle", "Motor timing", "Trim tabs"],
  other: ["Battery"],
};

/** Suggested spec names for a rig type, leaving out ones already in use. */
export function suggestedSpecs(
  type: VehicleType,
  used: readonly string[],
): string[] {
  const taken = new Set(used.map((name) => name.trim().toLowerCase()));
  return specTemplates[type].filter((name) => !taken.has(name.toLowerCase()));
}
