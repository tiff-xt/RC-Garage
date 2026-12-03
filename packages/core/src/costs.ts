import type { Component, Vehicle } from "./schemas";

/*
 * What a rig has cost. Prices are optional everywhere, so every figure here
 * counts only what was entered.
 */

export interface RigCost {
  /** Every part ever fitted that has a price, including ones since removed. */
  parts: number;
  /** How many parts carry a price, and how many do not. */
  pricedParts: number;
  unpricedParts: number;
  /** Purchase price plus parts. */
  total: number;
  /** Total less what the rig sold for. Null unless a sale price is set. */
  net: number | null;
  /** True when nothing at all has a price, so there is nothing to show. */
  empty: boolean;
}

const cents = (value: number) => Math.round(value * 100) / 100;

/** Adds up a rig's purchase price and the parts fitted to it over time. */
export function rigCost(
  vehicle: Pick<Vehicle, "id" | "purchasePrice" | "soldPrice">,
  components: readonly Pick<Component, "vehicleId" | "price">[],
): RigCost {
  let parts = 0;
  let pricedParts = 0;
  let unpricedParts = 0;
  for (const component of components) {
    if (component.vehicleId !== vehicle.id) continue;
    if (component.price === null) unpricedParts += 1;
    else {
      parts += component.price;
      pricedParts += 1;
    }
  }
  const total = cents((vehicle.purchasePrice ?? 0) + parts);
  return {
    parts: cents(parts),
    pricedParts,
    unpricedParts,
    total,
    net: vehicle.soldPrice === null ? null : cents(total - vehicle.soldPrice),
    empty:
      pricedParts === 0 &&
      vehicle.purchasePrice === null &&
      vehicle.soldPrice === null,
  };
}
