import type { GarageRepository } from "./repository";
import type { Component, Vehicle, VehicleEvent } from "./schemas";

export interface GarageData {
  vehicles: Vehicle[];
  components: Component[];
  events: VehicleEvent[];
}

/**
 * In-memory repository for local development and tests. Data lives for the
 * life of the process only.
 */
export class MemoryGarageRepository implements GarageRepository {
  private data: GarageData;

  constructor(seed?: GarageData) {
    this.data = structuredClone(
      seed ?? { vehicles: [], components: [], events: [] },
    );
  }

  listVehicles(ownerId: string): Promise<Vehicle[]> {
    return Promise.resolve(
      structuredClone(this.data.vehicles.filter((v) => v.ownerId === ownerId)),
    );
  }

  getVehicle(id: string): Promise<Vehicle | null> {
    const vehicle = this.data.vehicles.find((v) => v.id === id);
    return Promise.resolve(vehicle ? structuredClone(vehicle) : null);
  }

  insertVehicle(vehicle: Vehicle): Promise<void> {
    this.data.vehicles.push(structuredClone(vehicle));
    return Promise.resolve();
  }

  touchVehicle(id: string, updatedAt: string): Promise<void> {
    const vehicle = this.data.vehicles.find((v) => v.id === id);
    if (vehicle) vehicle.updatedAt = updatedAt;
    return Promise.resolve();
  }

  listComponents(vehicleId: string): Promise<Component[]> {
    return Promise.resolve(
      structuredClone(
        this.data.components.filter((c) => c.vehicleId === vehicleId),
      ),
    );
  }

  insertComponent(component: Component): Promise<void> {
    this.data.components.push(structuredClone(component));
    return Promise.resolve();
  }

  markComponentRemoved(id: string, removedAt: string): Promise<void> {
    const component = this.data.components.find((c) => c.id === id);
    if (component) component.removedAt = removedAt;
    return Promise.resolve();
  }

  listEvents(vehicleId: string): Promise<VehicleEvent[]> {
    return Promise.resolve(
      structuredClone(
        this.data.events.filter((e) => e.vehicleId === vehicleId),
      ),
    );
  }

  appendEvent(event: VehicleEvent): Promise<void> {
    this.data.events.push(structuredClone(event));
    return Promise.resolve();
  }

  async transaction<T>(work: (tx: GarageRepository) => Promise<T>): Promise<T> {
    const snapshot = structuredClone(this.data);
    try {
      return await work(this);
    } catch (error) {
      this.data = snapshot;
      throw error;
    }
  }
}
