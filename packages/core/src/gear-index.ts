import { isRetired } from "./batteries";
import type { Item } from "./schemas";

/*
 * Searching, filtering and sorting gear. Pure functions over the item list,
 * so the Gear page stays quick with hundreds of packs and spares, and the
 * rules live in one tested place.
 */

/** Which column a list is sorted by, and which way. */
export interface SortOrder<Key extends string> {
  by: Key;
  descending: boolean;
}

const words = (query: string | undefined) =>
  (query ?? "").toLowerCase().split(/\s+/).filter(Boolean);

const matches = (text: string, wanted: readonly string[]) =>
  wanted.every((word) => text.includes(word));

const text = (a: string | null, b: string | null) =>
  (a ?? "").localeCompare(b ?? "", undefined, {
    numeric: true,
    sensitivity: "base",
  });

const byName = (a: Item, b: Item) => text(a.name, b.name);

/**
 * Sorts by a column. Rows with nothing in that column go last whichever
 * way the sort runs, and ties fall back to the name.
 */
function sorted<Key extends string>(
  items: Item[],
  order: SortOrder<Key>,
  columns: Record<Key, (item: Item) => string | number | null>,
): Item[] {
  const value = columns[order.by];
  const direction = order.descending ? -1 : 1;
  return items.sort((a, b) => {
    const left = value(a);
    const right = value(b);
    if (left === null || right === null) {
      if (left !== right) return left === null ? 1 : -1;
      return byName(a, b);
    }
    const compared =
      typeof left === "number" && typeof right === "number"
        ? left - right
        : text(String(left), String(right));
    return compared * direction || byName(a, b);
  });
}

// Batteries

export type BatteryStatusFilter = "all" | "active" | "retired";
export type BatterySortKey =
  | "name"
  | "size"
  | "connector"
  | "resistance"
  | "cycles"
  | "lastUsed"
  | "bought"
  | "price";

export interface BatteryFilter {
  /** Free text. Every word must appear in the name, brand, size, plug or notes. */
  query?: string;
  cells?: number | "all";
  status?: BatteryStatusFilter;
  sort?: SortOrder<BatterySortKey>;
}

const batteryText = (battery: Item) =>
  [
    battery.name,
    battery.brand,
    battery.cells === null ? "" : `${battery.cells}s`,
    battery.capacityMah === null ? "" : `${battery.capacityMah}mah`,
    battery.cRating === null ? "" : `${battery.cRating}c`,
    battery.connector,
    battery.notes,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const batteryColumns: Record<
  BatterySortKey,
  (battery: Item) => string | number | null
> = {
  name: (battery) => battery.name,
  // Cell count first, then capacity within it.
  size: (battery) =>
    battery.cells === null && battery.capacityMah === null
      ? null
      : (battery.cells ?? 0) * 1_000_000 + (battery.capacityMah ?? 0),
  connector: (battery) => battery.connector,
  resistance: (battery) => battery.internalResistance,
  cycles: (battery) => battery.cycles,
  lastUsed: (battery) => battery.lastUsedOn,
  bought: (battery) => battery.purchasedOn,
  price: (battery) => battery.price,
};

/**
 * The batteries that match a filter, sorted. Whatever the sort, packs still
 * in use come before retired ones.
 */
export function filterBatteries(
  batteries: readonly Item[],
  filter: BatteryFilter = {},
): Item[] {
  const wanted = words(filter.query);
  const cells = filter.cells ?? "all";
  const status = filter.status ?? "all";
  const kept = batteries.filter(
    (battery) =>
      battery.kind === "battery" &&
      (cells === "all" || battery.cells === cells) &&
      (status === "all" || (status === "retired") === isRetired(battery)) &&
      matches(batteryText(battery), wanted),
  );
  const order = filter.sort ?? { by: "name", descending: false };
  const inOrder = sorted(kept, order, batteryColumns);
  return [
    ...inOrder.filter((battery) => !isRetired(battery)),
    ...inOrder.filter(isRetired),
  ];
}

/** The cell counts in a set of batteries, smallest first, with how many of each. */
export function cellCounts(
  batteries: readonly Item[],
): { cells: number; count: number }[] {
  const counts = new Map<number, number>();
  for (const battery of batteries) {
    if (battery.kind !== "battery" || battery.cells === null) continue;
    counts.set(battery.cells, (counts.get(battery.cells) ?? 0) + 1);
  }
  return [...counts]
    .map(([cells, count]) => ({ cells, count }))
    .sort((a, b) => a.cells - b.cells);
}

// Spares

export type SpareSortKey =
  "kind" | "part" | "quantity" | "origin" | "price" | "added";

export interface SpareFilter {
  /** Free text. Every word must appear in the name, brand, kind, origin or notes. */
  query?: string;
  /** A kind of part, such as "esc". */
  slot?: string;
  sort?: SortOrder<SpareSortKey>;
}

const slotOf = (spare: Item) => spare.slot ?? "part";

const spareText = (spare: Item) =>
  [
    spare.name,
    spare.brand,
    slotOf(spare),
    spare.partNumber,
    spare.origin,
    spare.notes,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const spareColumns: Record<
  SpareSortKey,
  (spare: Item) => string | number | null
> = {
  kind: slotOf,
  // As shown: brand first when there is one.
  part: (spare) => [spare.brand, spare.name].filter(Boolean).join(" "),
  quantity: (spare) => spare.quantity,
  origin: (spare) => spare.origin,
  price: (spare) => spare.price,
  added: (spare) => spare.createdAt,
};

/** The spares that match a filter, sorted. */
export function filterSpares(
  spares: readonly Item[],
  filter: SpareFilter = {},
): Item[] {
  const wanted = words(filter.query);
  const slot = filter.slot ?? "all";
  const kept = spares.filter(
    (spare) =>
      spare.kind === "spare" &&
      (slot === "all" || slotOf(spare) === slot) &&
      matches(spareText(spare), wanted),
  );
  return sorted(
    kept,
    filter.sort ?? { by: "kind", descending: false },
    spareColumns,
  );
}

/** The kinds of part in a set of spares, by name, with how many of each. */
export function slotCounts(
  spares: readonly Item[],
): { slot: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const spare of spares) {
    if (spare.kind !== "spare") continue;
    counts.set(slotOf(spare), (counts.get(slotOf(spare)) ?? 0) + 1);
  }
  return [...counts]
    .map(([slot, count]) => ({ slot, count }))
    .sort((a, b) => a.slot.localeCompare(b.slot));
}

// The headline numbers

export interface GearStats {
  batteriesInUse: number;
  batteriesRetired: number;
  /** Cycles across the packs still in use. */
  cycles: number;
  /** Different spares, and how many pieces that is counting quantities. */
  spares: number;
  sparePieces: number;
  /** What the priced spares add up to, and how many have no price. */
  sparesValue: number;
  unpricedSpares: number;
}

export function gearStats(items: readonly Item[], ownerId: string): GearStats {
  const stats: GearStats = {
    batteriesInUse: 0,
    batteriesRetired: 0,
    cycles: 0,
    spares: 0,
    sparePieces: 0,
    sparesValue: 0,
    unpricedSpares: 0,
  };
  for (const item of items) {
    if (item.ownerId !== ownerId) continue;
    if (item.kind === "battery") {
      if (isRetired(item)) stats.batteriesRetired += 1;
      else {
        stats.batteriesInUse += 1;
        stats.cycles += item.cycles;
      }
    } else {
      stats.spares += 1;
      stats.sparePieces += item.quantity;
      if (item.price === null) stats.unpricedSpares += 1;
      else stats.sparesValue += item.price * item.quantity;
    }
  }
  stats.sparesValue = Math.round(stats.sparesValue * 100) / 100;
  return stats;
}
