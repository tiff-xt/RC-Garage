import type { GarageData, Vehicle, VehicleEvent, VehicleType } from "./schemas";
import { dueReminderCount, isSnoozed, packsIn } from "./runs";
import { compareEventsNewestFirst } from "./selectors";

/*
 * The garage list: one row per rig with what its card shows, and filtering
 * over those rows.
 *
 * Built to stay quick as a garage grows. The rows are made in a single pass
 * over the parts and the history, however many rigs there are, and each row
 * carries its searchable text ready lower-cased. Filtering is then one
 * cheap check per rig on every keystroke, with nothing recomputed.
 */

export interface GarageRow {
  vehicle: Vehicle;
  /** Parts fitted right now. */
  partCount: number;
  /** Most recent history entry, if any. */
  latestEvent: VehicleEvent | undefined;
  /** Packs run over the rig's whole life. */
  packs: number;
  /** When it last ran, if it ever has. */
  lastRunAt: string | undefined;
  /** Maintenance reminders that are due now. Always 0 for a sold rig. */
  dueCount: number;
  /** To-dos not yet ticked off, leaving out any that have been put off. */
  openTodoCount: number;
  /** A sold rig is kept as a record, shown apart from the active ones. */
  sold: boolean;
  /** Starred, so it leads the active rigs. A sold rig never counts. */
  favorite: boolean;
  /** Lower-cased text the search box matches against. */
  searchText: string;
}

export type RigStatusFilter = "all" | "active" | "sold";

export interface GarageFilter {
  /** Free text. Every word must appear somewhere in the rig's details. */
  query?: string;
  type?: VehicleType | "all";
  status?: RigStatusFilter;
  /** Show starred rigs only. */
  favoritesOnly?: boolean;
}

export const isSold = (vehicle: Vehicle): boolean => vehicle.soldOn !== null;

/**
 * Rows for every rig an owner has: favourites first, then the other active
 * rigs, then sold ones, each group by name. `typeLabels` lets the search match "truck" or "crawler" as
 * the person sees them.
 */
export function selectGarageRows(
  data: GarageData,
  ownerId: string,
  typeLabels: Partial<Record<VehicleType, string>> = {},
  now: Date = new Date(),
): GarageRow[] {
  const partCounts = new Map<string, number>();
  for (const component of data.components) {
    if (component.removedAt !== null) continue;
    partCounts.set(
      component.vehicleId,
      (partCounts.get(component.vehicleId) ?? 0) + 1,
    );
  }

  // Only rigs with reminders need their history gathered up.
  const watched = new Map<string, VehicleEvent[]>();
  for (const vehicle of data.vehicles) {
    if (vehicle.reminders.length > 0) watched.set(vehicle.id, []);
  }

  const latest = new Map<string, VehicleEvent>();
  const packs = new Map<string, number>();
  const lastRun = new Map<string, string>();
  for (const event of data.events) {
    if (event.type === "run") {
      watched.get(event.vehicleId)?.push(event);
      packs.set(
        event.vehicleId,
        (packs.get(event.vehicleId) ?? 0) + packsIn(event),
      );
      const last = lastRun.get(event.vehicleId);
      if (last === undefined || event.occurredAt > last) {
        lastRun.set(event.vehicleId, event.occurredAt);
      }
    }
    const current = latest.get(event.vehicleId);
    if (!current || compareEventsNewestFirst(event, current) < 0) {
      latest.set(event.vehicleId, event);
    }
  }

  return data.vehicles
    .filter((vehicle) => vehicle.ownerId === ownerId)
    .map((vehicle) => ({
      vehicle,
      partCount: partCounts.get(vehicle.id) ?? 0,
      latestEvent: latest.get(vehicle.id),
      packs: packs.get(vehicle.id) ?? 0,
      lastRunAt: lastRun.get(vehicle.id),
      dueCount: isSold(vehicle)
        ? 0
        : dueReminderCount(
            vehicle.reminders,
            watched.get(vehicle.id) ?? [],
            now,
          ),
      openTodoCount: vehicle.todos.filter(
        (todo) => !todo.done && !isSnoozed(todo, now),
      ).length,
      sold: isSold(vehicle),
      favorite: vehicle.favorite && !isSold(vehicle),
      searchText: [
        vehicle.name,
        vehicle.make,
        vehicle.model,
        typeLabels[vehicle.type] ?? vehicle.type,
        ...Object.values(vehicle.specs),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase(),
    }))
    .sort(
      (a, b) =>
        Number(a.sold) - Number(b.sold) ||
        Number(b.favorite) - Number(a.favorite) ||
        a.vehicle.name.localeCompare(b.vehicle.name),
    );
}

/** The rows that match a filter, in the order they were given. */
export function filterGarageRows(
  rows: readonly GarageRow[],
  filter: GarageFilter,
): GarageRow[] {
  const words = (filter.query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const type = filter.type ?? "all";
  const status = filter.status ?? "all";
  const favoritesOnly = filter.favoritesOnly ?? false;
  if (
    words.length === 0 &&
    type === "all" &&
    status === "all" &&
    !favoritesOnly
  ) {
    return [...rows];
  }
  return rows.filter(
    (row) =>
      (!favoritesOnly || row.favorite) &&
      (type === "all" || row.vehicle.type === type) &&
      (status === "all" || (status === "sold") === row.sold) &&
      words.every((word) => row.searchText.includes(word)),
  );
}

/** True when a filter would hide anything. */
export function isFiltering(filter: GarageFilter): boolean {
  return (
    Boolean(filter.query?.trim()) ||
    (filter.type ?? "all") !== "all" ||
    (filter.status ?? "all") !== "all" ||
    Boolean(filter.favoritesOnly)
  );
}

/** The ways the garage list can be ordered. */
export const garageSorts = [
  "name",
  "lastRun",
  "packs",
  "due",
  "changed",
  "added",
] as const;
export type GarageSort = (typeof garageSorts)[number];

/**
 * Orders rows for the garage page. Whatever the order asked for, rigs still
 * in the garage come before sold ones and favourites lead their group, so a
 * starred rig is always near the top of whatever the filters leave. Ties
 * fall back to the name.
 */
export function sortGarageRows(
  rows: readonly GarageRow[],
  by: GarageSort = "name",
): GarageRow[] {
  const newestFirst = (a: string | undefined, b: string | undefined) =>
    (b ?? "").localeCompare(a ?? "");
  const order: Record<GarageSort, (a: GarageRow, b: GarageRow) => number> = {
    name: () => 0,
    lastRun: (a, b) => newestFirst(a.lastRunAt, b.lastRunAt),
    packs: (a, b) => b.packs - a.packs,
    due: (a, b) => b.dueCount - a.dueCount || b.openTodoCount - a.openTodoCount,
    changed: (a, b) =>
      newestFirst(a.latestEvent?.occurredAt, b.latestEvent?.occurredAt),
    added: (a, b) => newestFirst(a.vehicle.createdAt, b.vehicle.createdAt),
  };
  return [...rows].sort(
    (a, b) =>
      Number(a.sold) - Number(b.sold) ||
      Number(b.favorite) - Number(a.favorite) ||
      order[by](a, b) ||
      a.vehicle.name.localeCompare(b.vehicle.name),
  );
}
