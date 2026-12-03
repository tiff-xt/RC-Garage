import {
  GEAR_HISTORY_ID,
  type Component,
  type GarageData,
  type Vehicle,
  type VehicleEvent,
} from "./schemas";

/**
 * Pure read helpers over a whole garage. The guest-mode UI holds the garage
 * in memory and derives every screen from it with these, so ordering and
 * filtering rules live in one place.
 */

export interface VehicleProfile {
  vehicle: Vehicle;
  /** Parts fitted right now, sorted by slot. */
  components: Component[];
  /** Full history, newest first. */
  history: VehicleEvent[];
}

export interface HistoryEntry extends VehicleEvent {
  vehicleName: string;
}

/** Newest first; ties broken by when the entry was recorded. */
export function compareEventsNewestFirst(
  a: VehicleEvent,
  b: VehicleEvent,
): number {
  return (
    b.occurredAt.localeCompare(a.occurredAt) ||
    b.recordedAt.localeCompare(a.recordedAt)
  );
}

export function sortVehicles(vehicles: Vehicle[]): Vehicle[] {
  return [...vehicles].sort((a, b) => a.name.localeCompare(b.name));
}

export function activeComponents(components: Component[]): Component[] {
  return components
    .filter((component) => component.removedAt === null)
    .sort((a, b) => a.slot.localeCompare(b.slot));
}

export function selectVehicles(data: GarageData, ownerId: string): Vehicle[] {
  return sortVehicles(data.vehicles.filter((v) => v.ownerId === ownerId));
}

export function selectProfile(
  data: GarageData,
  vehicleId: string,
): VehicleProfile | null {
  const vehicle = data.vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) return null;
  return {
    vehicle,
    components: activeComponents(
      data.components.filter((c) => c.vehicleId === vehicleId),
    ),
    history: data.events
      .filter((e) => e.vehicleId === vehicleId)
      .sort(compareEventsNewestFirst),
  };
}

/** Every entry across an owner's rigs, newest first, with the rig's name. */
export function selectHistory(
  data: GarageData,
  ownerId: string,
): HistoryEntry[] {
  const names = new Map(
    data.vehicles
      .filter((v) => v.ownerId === ownerId)
      .map((v) => [v.id, v.name]),
  );
  const rigEntries = data.events.flatMap((event) => {
    const vehicleName = names.get(event.vehicleId);
    return vehicleName === undefined ? [] : [{ ...event, vehicleName }];
  });
  // Gear history is listed with rig history, under "Gear" in place of a rig.
  const gearEntries: HistoryEntry[] = data.gearEvents
    .filter((event) => event.ownerId === ownerId)
    .map((event) => ({
      id: event.id,
      vehicleId: GEAR_HISTORY_ID,
      vehicleName: "Gear",
      type: "gear",
      summary: event.summary,
      detail: event.detail,
      before: null,
      after: null,
      source: event.source,
      occurredAt: event.occurredAt,
      recordedAt: event.recordedAt,
      editedAt: null,
    }));
  return [...rigEntries, ...gearEntries].sort(compareEventsNewestFirst);
}

/** Latest entry for one rig, if it has any. */
export function selectLatestEvent(
  data: GarageData,
  vehicleId: string,
): VehicleEvent | undefined {
  return data.events
    .filter((e) => e.vehicleId === vehicleId)
    .sort(compareEventsNewestFirst)[0];
}

/**
 * Only entries a person wrote (notes, maintenance, runs) can be corrected
 * or deleted. Entries the app
 * records itself (rig added, part swapped, spec changed) are locked so the
 * history stays trustworthy.
 */
export function isEntryEditable(event: VehicleEvent): boolean {
  return (
    event.type === "note" ||
    event.type === "maintenance" ||
    event.type === "run"
  );
}

/** Case-insensitive match of a search term against the text of an entry. */
export function entryMatches(entry: HistoryEntry, term: string): boolean {
  const needle = term.trim().toLowerCase();
  if (!needle) return true;
  return [
    entry.summary,
    entry.detail,
    entry.before,
    entry.after,
    entry.vehicleName,
  ].some((value) => value?.toLowerCase().includes(needle));
}
