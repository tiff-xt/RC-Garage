import type { Component, Vehicle, VehicleEvent } from "./schemas";

/**
 * Storage contract for garage data. The app only ever talks to this
 * interface, so the in-memory version used today can be swapped for a
 * Postgres one without touching services or UI.
 */
export interface GarageRepository {
  listVehicles(ownerId: string): Promise<Vehicle[]>;
  getVehicle(id: string): Promise<Vehicle | null>;
  insertVehicle(vehicle: Vehicle): Promise<void>;
  touchVehicle(id: string, updatedAt: string): Promise<void>;

  /** Components for a vehicle, including removed ones. */
  listComponents(vehicleId: string): Promise<Component[]>;
  insertComponent(component: Component): Promise<void>;
  markComponentRemoved(id: string, removedAt: string): Promise<void>;

  /** Full history for a vehicle, in no guaranteed order. */
  listEvents(vehicleId: string): Promise<VehicleEvent[]>;
  appendEvent(event: VehicleEvent): Promise<void>;

  /**
   * Runs `work` so that either every write inside it is kept or none is.
   * A profile change and its history entry must always go through this.
   */
  transaction<T>(work: (tx: GarageRepository) => Promise<T>): Promise<T>;
}
