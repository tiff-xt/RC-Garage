import type { GarageRepository } from "./repository";
import type {
  Component,
  GarageData,
  GearEvent,
  Item,
  Vehicle,
  VehicleEvent,
} from "./schemas";

export function emptyGarageData(): GarageData {
  return {
    vehicles: [],
    components: [],
    events: [],
    items: [],
    gearEvents: [],
  };
}

export interface MemoryGarageRepositoryOptions {
  /**
   * Called with a fresh copy of the data after every committed change.
   * Guest mode uses this to save to browser storage and refresh the UI.
   */
  onChange?: (data: GarageData) => void;
}

/**
 * Repository that keeps everything in memory. On its own it backs tests;
 * with `onChange` it backs guest mode, where the data is mirrored to the
 * browser.
 */
export class MemoryGarageRepository implements GarageRepository {
  private data: GarageData;
  private transactionDepth = 0;
  private readonly onChange: ((data: GarageData) => void) | undefined;

  constructor(seed?: GarageData, options: MemoryGarageRepositoryOptions = {}) {
    this.data = structuredClone(seed ?? emptyGarageData());
    this.onChange = options.onChange;
  }

  /** A copy of everything currently stored. */
  getData(): GarageData {
    return structuredClone(this.data);
  }

  /** Swaps in a whole new data set, for example after another tab saved. */
  replaceData(data: GarageData, options: { silent?: boolean } = {}): void {
    this.data = structuredClone(data);
    if (!options.silent) this.notify();
  }

  private notify(): void {
    if (this.transactionDepth === 0) this.onChange?.(this.getData());
  }

  private committed(): Promise<void> {
    this.notify();
    return Promise.resolve();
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
    return this.committed();
  }

  updateVehicle(vehicle: Vehicle): Promise<void> {
    const index = this.data.vehicles.findIndex((v) => v.id === vehicle.id);
    if (index !== -1) this.data.vehicles[index] = structuredClone(vehicle);
    return this.committed();
  }

  touchVehicle(id: string, updatedAt: string): Promise<void> {
    const vehicle = this.data.vehicles.find((v) => v.id === id);
    if (vehicle) vehicle.updatedAt = updatedAt;
    return this.committed();
  }

  deleteVehicle(id: string): Promise<void> {
    this.data.vehicles = this.data.vehicles.filter((v) => v.id !== id);
    this.data.components = this.data.components.filter(
      (c) => c.vehicleId !== id,
    );
    this.data.events = this.data.events.filter((e) => e.vehicleId !== id);
    return this.committed();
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
    return this.committed();
  }

  markComponentRemoved(id: string, removedAt: string): Promise<void> {
    const component = this.data.components.find((c) => c.id === id);
    if (component) component.removedAt = removedAt;
    return this.committed();
  }

  listEvents(vehicleId: string): Promise<VehicleEvent[]> {
    return Promise.resolve(
      structuredClone(
        this.data.events.filter((e) => e.vehicleId === vehicleId),
      ),
    );
  }

  getEvent(id: string): Promise<VehicleEvent | null> {
    const event = this.data.events.find((e) => e.id === id);
    return Promise.resolve(event ? structuredClone(event) : null);
  }

  appendEvent(event: VehicleEvent): Promise<void> {
    this.data.events.push(structuredClone(event));
    return this.committed();
  }

  updateEvent(event: VehicleEvent): Promise<void> {
    const index = this.data.events.findIndex((e) => e.id === event.id);
    if (index !== -1) this.data.events[index] = structuredClone(event);
    return this.committed();
  }

  deleteEvent(id: string): Promise<void> {
    this.data.events = this.data.events.filter((e) => e.id !== id);
    return this.committed();
  }

  listItems(ownerId: string): Promise<Item[]> {
    return Promise.resolve(
      structuredClone(this.data.items.filter((i) => i.ownerId === ownerId)),
    );
  }

  getItem(id: string): Promise<Item | null> {
    const item = this.data.items.find((i) => i.id === id);
    return Promise.resolve(item ? structuredClone(item) : null);
  }

  insertItem(item: Item): Promise<void> {
    this.data.items.push(structuredClone(item));
    return this.committed();
  }

  updateItem(item: Item): Promise<void> {
    const index = this.data.items.findIndex((i) => i.id === item.id);
    if (index !== -1) this.data.items[index] = structuredClone(item);
    return this.committed();
  }

  deleteItem(id: string): Promise<void> {
    this.data.items = this.data.items.filter((i) => i.id !== id);
    return this.committed();
  }

  listGearEvents(ownerId: string): Promise<GearEvent[]> {
    return Promise.resolve(
      structuredClone(
        this.data.gearEvents.filter((e) => e.ownerId === ownerId),
      ),
    );
  }

  appendGearEvent(event: GearEvent): Promise<void> {
    this.data.gearEvents.push(structuredClone(event));
    return this.committed();
  }

  deleteGearEvents(ownerId: string): Promise<void> {
    this.data.gearEvents = this.data.gearEvents.filter(
      (e) => e.ownerId !== ownerId,
    );
    return this.committed();
  }

  async transaction<T>(work: (tx: GarageRepository) => Promise<T>): Promise<T> {
    const snapshot = structuredClone(this.data);
    this.transactionDepth += 1;
    let result: T;
    try {
      result = await work(this);
    } catch (error) {
      this.data = snapshot;
      this.transactionDepth -= 1;
      throw error;
    }
    this.transactionDepth -= 1;
    await this.committed();
    return result;
  }
}
