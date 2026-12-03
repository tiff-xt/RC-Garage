import { batterySpec, isRetired } from "./batteries";
import type { Item } from "./schemas";

/*
 * Searching, filtering and sorting gear. Pure functions over the item list,
 * so the Gear page stays quick with hundreds of packs and spares, and the
 * rules live in one tested place.
 */

const words = (query: string | undefined) =>
  (query ?? "").toLowerCase().split(/\s+/).filter(Boolean);

const matches = (text: string, wanted: readonly string[]) =>
  wanted.every((word) => text.includes(word));

const byName = (a: Item, b: Item) =>
  a.name.localeCompare(b.name, undefined, { numeric: true });

// Batteries

export type BatteryStatusFilter = "all" | "active" | "retired";
export type BatterySort = "name" | "most-cycles" | "fewest-cycles" | "newest";

export interface BatteryFilter {
  /** Free text. Every word must appear in the name, brand, spec or notes. */
  query?: string;
  cells?: number | "all";
  status?: BatteryStatusFilter;
  sort?: BatterySort;
}

const batteryText = (battery: Item) =>
  [battery.name, battery.brand, batterySpec(battery), battery.notes]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const batterySorts: Record<BatterySort, (a: Item, b: Item) => number> = {
  name: byName,
  "most-cycles": (a, b) => b.cycles - a.cycles || byName(a, b),
  "fewest-cycles": (a, b) => a.cycles - b.cycles || byName(a, b),
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt) || byName(a, b),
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
  const sort = batterySorts[filter.sort ?? "name"];
  return batteries
    .filter(
      (battery) =>
        battery.kind === "battery" &&
        (cells === "all" || battery.cells === cells) &&
        (status === "all" || (status === "retired") === isRetired(battery)) &&
        matches(batteryText(battery), wanted),
    )
    .sort((a, b) => Number(isRetired(a)) - Number(isRetired(b)) || sort(a, b));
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

export type SpareSort = "kind" | "name" | "newest" | "price";

export interface SpareFilter {
  /** Free text. Every word must appear in the name, brand, kind, origin or notes. */
  query?: string;
  /** A kind of part, such as "esc". */
  slot?: string;
  sort?: SpareSort;
}

const slotOf = (spare: Item) => spare.slot ?? "part";

const spareText = (spare: Item) =>
  [spare.name, spare.brand, slotOf(spare), spare.origin, spare.notes]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const spareSorts: Record<SpareSort, (a: Item, b: Item) => number> = {
  kind: (a, b) => slotOf(a).localeCompare(slotOf(b)) || byName(a, b),
  name: byName,
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt) || byName(a, b),
  // Dearest first. Spares with no price go last.
  price: (a, b) => (b.price ?? -1) - (a.price ?? -1) || byName(a, b),
};

/** The spares that match a filter, sorted. */
export function filterSpares(
  spares: readonly Item[],
  filter: SpareFilter = {},
): Item[] {
  const wanted = words(filter.query);
  const slot = filter.slot ?? "all";
  return spares
    .filter(
      (spare) =>
        spare.kind === "spare" &&
        (slot === "all" || slotOf(spare) === slot) &&
        matches(spareText(spare), wanted),
    )
    .sort(spareSorts[filter.sort ?? "kind"]);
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

/** Splits spares into runs that share a kind, keeping the order given. */
export function groupSparesBySlot(
  spares: readonly Item[],
): { slot: string; spares: Item[] }[] {
  const groups: { slot: string; spares: Item[] }[] = [];
  for (const spare of spares) {
    const last = groups.at(-1);
    if (last?.slot === slotOf(spare)) last.spares.push(spare);
    else groups.push({ slot: slotOf(spare), spares: [spare] });
  }
  return groups;
}

// The headline numbers

export interface GearStats {
  batteriesInUse: number;
  batteriesRetired: number;
  /** Cycles across the packs still in use. */
  cycles: number;
  /** The most cycles on any one pack in use, for showing wear side by side. */
  mostCycles: number;
  spares: number;
  /** What the priced spares add up to, and how many have no price. */
  sparesValue: number;
  unpricedSpares: number;
}

export function gearStats(items: readonly Item[], ownerId: string): GearStats {
  const stats: GearStats = {
    batteriesInUse: 0,
    batteriesRetired: 0,
    cycles: 0,
    mostCycles: 0,
    spares: 0,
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
        stats.mostCycles = Math.max(stats.mostCycles, item.cycles);
      }
    } else {
      stats.spares += 1;
      if (item.price === null) stats.unpricedSpares += 1;
      else stats.sparesValue += item.price;
    }
  }
  stats.sparesValue = Math.round(stats.sparesValue * 100) / 100;
  return stats;
}
