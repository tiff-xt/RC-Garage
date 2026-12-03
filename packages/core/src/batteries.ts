import type { Item } from "./schemas";

/** "4S 5000mAh" from whatever of the two is known, or an empty string. */
export function batterySpec(
  battery: Pick<Item, "cells" | "capacityMah">,
): string {
  return [
    battery.cells === null ? "" : `${battery.cells}S`,
    battery.capacityMah === null ? "" : `${battery.capacityMah}mAh`,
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
