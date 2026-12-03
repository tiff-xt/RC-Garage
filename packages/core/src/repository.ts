import type {
  Component,
  GearEvent,
  Item,
  Vehicle,
  VehicleEvent,
} from "./schemas";

/**
 * Storage contract for garage data. The app only ever talks to this
 * interface, so browser storage (guest mode) and Postgres (signed-in users)
 * are interchangeable without touching services or UI.
 */
export interface GarageRepository {
  listVehicles(ownerId: string): Promise<Vehicle[]>;
  getVehicle(id: string): Promise<Vehicle | null>;
  insertVehicle(vehicle: Vehicle): Promise<void>;
  /** Replaces the stored vehicle with the same id. */
  updateVehicle(vehicle: Vehicle): Promise<void>;
  touchVehicle(id: string, updatedAt: string): Promise<void>;
  /** Deletes a vehicle together with its components and history. */
  deleteVehicle(id: string): Promise<void>;

  /** Components for a vehicle, including removed ones. */
  listComponents(vehicleId: string): Promise<Component[]>;
  insertComponent(component: Component): Promise<void>;
  markComponentRemoved(id: string, removedAt: string): Promise<void>;

  /** Full history for a vehicle, in no guaranteed order. */
  listEvents(vehicleId: string): Promise<VehicleEvent[]>;
  getEvent(id: string): Promise<VehicleEvent | null>;
  appendEvent(event: VehicleEvent): Promise<void>;
  /** Replaces the stored event with the same id. Used for corrections only. */
  updateEvent(event: VehicleEvent): Promise<void>;
  deleteEvent(id: string): Promise<void>;

  /** Spares and batteries belonging to an owner. */
  listItems(ownerId: string): Promise<Item[]>;
  getItem(id: string): Promise<Item | null>;
  insertItem(item: Item): Promise<void>;
  /** Replaces the stored item with the same id. */
  updateItem(item: Item): Promise<void>;
  deleteItem(id: string): Promise<void>;

  /** History of an owner's spares and batteries. Append-only. */
  listGearEvents(ownerId: string): Promise<GearEvent[]>;
  appendGearEvent(event: GearEvent): Promise<void>;
  /** Removes all of an owner's gear history, for "delete all my data". */
  deleteGearEvents(ownerId: string): Promise<void>;

  /**
   * Runs `work` so that either every write inside it is kept or none is.
   * A profile change and its history entry must always go through this.
   */
  transaction<T>(work: (tx: GarageRepository) => Promise<T>): Promise<T>;
}
