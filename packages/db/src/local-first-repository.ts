import type {
  Component,
  GarageRepository,
  GearEvent,
  Item,
  MemoryGarageRepository,
  Vehicle,
  VehicleEvent,
} from "@rc-fleets/core";
import {
  RemoteGarageRepository,
  type GarageBackend,
  type GarageOp,
} from "./remote-repository";

/**
 * A repository that answers from a local copy and records every change as
 * the batch of operations the database would need to make the same change.
 *
 * Reads never wait for the network. Each write is applied to the local copy
 * and added to the batch for its transaction. When a transaction finishes,
 * its batch is handed over once, to be sent now or later. If the work throws,
 * the local copy is put back and nothing is handed over.
 */
class LocalFirstRepository implements GarageRepository {
  constructor(
    private readonly local: GarageRepository,
    private readonly recorder: GarageRepository,
  ) {}

  listVehicles(ownerId: string): Promise<Vehicle[]> {
    return this.local.listVehicles(ownerId);
  }
  getVehicle(id: string): Promise<Vehicle | null> {
    return this.local.getVehicle(id);
  }
  listComponents(vehicleId: string): Promise<Component[]> {
    return this.local.listComponents(vehicleId);
  }
  listEvents(vehicleId: string): Promise<VehicleEvent[]> {
    return this.local.listEvents(vehicleId);
  }
  getEvent(id: string): Promise<VehicleEvent | null> {
    return this.local.getEvent(id);
  }
  listItems(ownerId: string): Promise<Item[]> {
    return this.local.listItems(ownerId);
  }
  getItem(id: string): Promise<Item | null> {
    return this.local.getItem(id);
  }

  async insertVehicle(vehicle: Vehicle): Promise<void> {
    await this.local.insertVehicle(vehicle);
    await this.recorder.insertVehicle(vehicle);
  }
  async updateVehicle(vehicle: Vehicle): Promise<void> {
    await this.local.updateVehicle(vehicle);
    await this.recorder.updateVehicle(vehicle);
  }
  async touchVehicle(id: string, updatedAt: string): Promise<void> {
    await this.local.touchVehicle(id, updatedAt);
    await this.recorder.touchVehicle(id, updatedAt);
  }
  async deleteVehicle(id: string): Promise<void> {
    await this.local.deleteVehicle(id);
    await this.recorder.deleteVehicle(id);
  }
  async insertComponent(component: Component): Promise<void> {
    await this.local.insertComponent(component);
    await this.recorder.insertComponent(component);
  }
  async markComponentRemoved(id: string, removedAt: string): Promise<void> {
    await this.local.markComponentRemoved(id, removedAt);
    await this.recorder.markComponentRemoved(id, removedAt);
  }
  async appendEvent(event: VehicleEvent): Promise<void> {
    await this.local.appendEvent(event);
    await this.recorder.appendEvent(event);
  }
  async updateEvent(event: VehicleEvent): Promise<void> {
    await this.local.updateEvent(event);
    await this.recorder.updateEvent(event);
  }
  async deleteEvent(id: string): Promise<void> {
    await this.local.deleteEvent(id);
    await this.recorder.deleteEvent(id);
  }
  async insertItem(item: Item): Promise<void> {
    await this.local.insertItem(item);
    await this.recorder.insertItem(item);
  }
  async updateItem(item: Item): Promise<void> {
    await this.local.updateItem(item);
    await this.recorder.updateItem(item);
  }
  async deleteItem(id: string): Promise<void> {
    await this.local.deleteItem(id);
    await this.recorder.deleteItem(id);
  }

  listGearEvents(ownerId: string): Promise<GearEvent[]> {
    return this.local.listGearEvents(ownerId);
  }
  async appendGearEvent(event: GearEvent): Promise<void> {
    await this.local.appendGearEvent(event);
    await this.recorder.appendGearEvent(event);
  }
  async deleteGearEvents(ownerId: string): Promise<void> {
    await this.local.deleteGearEvents(ownerId);
    await this.recorder.deleteGearEvents(ownerId);
  }

  transaction<T>(work: (tx: GarageRepository) => Promise<T>): Promise<T> {
    // The recorder hands its batch over only if the work finishes, and the
    // local copy undoes itself if the work throws.
    return this.recorder.transaction((recorderTx) =>
      this.local.transaction((localTx) =>
        work(new LocalFirstRepository(localTx, recorderTx)),
      ),
    );
  }
}

/**
 * Builds a local-first repository over an in-memory garage. `onBatch` is
 * called with each finished batch of operations, in the order they were made.
 */
export function createLocalFirstRepository(
  local: MemoryGarageRepository,
  onBatch: (ops: GarageOp[]) => void,
): GarageRepository {
  const recordingBackend: GarageBackend = {
    select: () =>
      Promise.reject(new Error("The recorder never reads from the database.")),
    applyOps: (ops) => {
      onBatch(ops);
      return Promise.resolve();
    },
  };
  return new LocalFirstRepository(
    local,
    new RemoteGarageRepository(recordingBackend),
  );
}
