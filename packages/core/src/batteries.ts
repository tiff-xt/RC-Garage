import type { Item } from "./schemas";

/** "4S 5000mAh 100C" from whatever of the three is known, or an empty string. */
export function batterySpec(
  battery: Pick<Item, "cells" | "capacityMah"> & Partial<Pick<Item, "cRating">>,
): string {
  return [
    battery.cells === null ? "" : `${battery.cells}S`,
    battery.capacityMah === null ? "" : `${battery.capacityMah}mAh`,
    battery.cRating == null ? "" : `${battery.cRating}C`,
  ]
    .filter(Boolean)
    .join(" ");
}

export const isRetired = (battery: Pick<Item, "retiredOn">): boolean =>
  battery.retiredOn !== null;

/** An owner's batteries: packs in use first, then retired ones, by name. */
export function selectBatteries(
  items: readonly Item[],
  ownerId: string,
): Item[] {
  return items
    .filter((item) => item.kind === "battery" && item.ownerId === ownerId)
    .sort(
      (a, b) =>
        Number(isRetired(a)) - Number(isRetired(b)) ||
        a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
}

/** Plugs people commonly use, offered as suggestions. Any text is accepted. */
export const batteryConnectors = [
  "XT30",
  "XT60",
  "XT90",
  "XT90-S",
  "EC3",
  "EC5",
  "IC3",
  "IC5",
  "QS8",
  "Deans (T-plug)",
  "Traxxas iD",
  "Tamiya",
  "JST",
  "BT2.0",
  "PH2.0",
  "Bullets",
] as const;

/** Internal resistance as shown: "3.2 mΩ". */
export function formatResistance(milliohms: number): string {
  return `${Number(milliohms.toFixed(2))} mΩ`;
}
