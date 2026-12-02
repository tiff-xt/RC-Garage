import type { GarageRepository } from "./repository";
import {
  addNoteInputSchema,
  createVehicleInputSchema,
  installPartInputSchema,
  type AddNoteInput,
  type Component,
  type CreateVehicleInput,
  type InstallPartInput,
  type Vehicle,
  type VehicleEvent,
} from "./schemas";

export class VehicleNotFoundError extends Error {
  constructor(readonly vehicleId: string) {
    super(`Vehicle not found: ${vehicleId}`);
    this.name = "VehicleNotFoundError";
  }
}

export interface VehicleProfile {
  vehicle: Vehicle;
  /** Parts fitted right now, sorted by slot. */
  components: Component[];
  /** Full history, newest first. */
  history: VehicleEvent[];
}

export interface GarageServiceOptions {
  /** Injected so tests can control time. */
  now?: () => Date;
  /** Injected so tests can control ids. */
  newId?: () => string;
}

export type GarageService = ReturnType<typeof createGarageService>;

/**
 * The one set of operations for garage data. The web UI, API routes and AI
 * chat tools all call these, so a change made in chat behaves exactly like
 * one made in a form.
 */
export function createGarageService(
  repo: GarageRepository,
  options: GarageServiceOptions = {},
) {
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? (() => crypto.randomUUID());

  async function requireVehicle(
    tx: GarageRepository,
    vehicleId: string,
  ): Promise<Vehicle> {
    const vehicle = await tx.getVehicle(vehicleId);
    if (!vehicle) throw new VehicleNotFoundError(vehicleId);
    return vehicle;
  }

  async function getHistory(vehicleId: string): Promise<VehicleEvent[]> {
    const events = await repo.listEvents(vehicleId);
    return events.sort(
      (a, b) =>
        b.occurredAt.localeCompare(a.occurredAt) ||
        b.recordedAt.localeCompare(a.recordedAt),
    );
  }

  return {
    async listVehicles(ownerId: string): Promise<Vehicle[]> {
      const vehicles = await repo.listVehicles(ownerId);
      return vehicles.sort((a, b) => a.name.localeCompare(b.name));
    },

    async getVehicleProfile(vehicleId: string): Promise<VehicleProfile | null> {
      const vehicle = await repo.getVehicle(vehicleId);
      if (!vehicle) return null;
      const [components, history] = await Promise.all([
        repo.listComponents(vehicleId),
        getHistory(vehicleId),
      ]);
      return {
        vehicle,
        components: components
          .filter((c) => c.removedAt === null)
          .sort((a, b) => a.slot.localeCompare(b.slot)),
        history,
      };
    },

    getHistory,

    async createVehicle(input: CreateVehicleInput): Promise<Vehicle> {
      const data = createVehicleInputSchema.parse(input);
      const timestamp = now().toISOString();
      const vehicle: Vehicle = {
        id: newId(),
        ownerId: data.ownerId,
        name: data.name,
        type: data.type,
        make: data.make ?? null,
        model: data.model ?? null,
        notes: data.notes ?? null,
        specs: data.specs ?? {},
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await repo.transaction(async (tx) => {
        await tx.insertVehicle(vehicle);
        await tx.appendEvent({
          id: newId(),
          vehicleId: vehicle.id,
          type: "created",
          summary: `Added ${vehicle.name} to the garage`,
          detail: null,
          before: null,
          after: null,
          source: "manual",
          occurredAt: timestamp,
          recordedAt: timestamp,
        });
      });
      return vehicle;
    },

    /**
     * Fits a part to a slot. Whatever was in that slot is marked removed, and
     * one history entry records the swap. All of it happens in a single
     * transaction, so the profile and the log can never disagree.
     */
    async installPart(input: InstallPartInput): Promise<VehicleEvent> {
      const data = installPartInputSchema.parse(input);
      const recordedAt = now().toISOString();
      const occurredAt = data.occurredAt ?? recordedAt;

      return repo.transaction(async (tx) => {
        await requireVehicle(tx, data.vehicleId);
        const components = await tx.listComponents(data.vehicleId);
        const previous = components.find(
          (c) => c.slot === data.slot && c.removedAt === null,
        );
        if (previous) await tx.markComponentRemoved(previous.id, occurredAt);

        await tx.insertComponent({
          id: newId(),
          vehicleId: data.vehicleId,
          slot: data.slot,
          name: data.name,
          installedAt: occurredAt,
          removedAt: null,
        });

        const event: VehicleEvent = {
          id: newId(),
          vehicleId: data.vehicleId,
          type: "part_installed",
          summary: `Installed ${data.name} (${data.slot})`,
          detail: data.note ?? null,
          before: previous?.name ?? null,
          after: data.name,
          source: data.source,
          occurredAt,
          recordedAt,
        };
        await tx.appendEvent(event);
        await tx.touchVehicle(data.vehicleId, recordedAt);
        return event;
      });
    },

    async addNote(input: AddNoteInput): Promise<VehicleEvent> {
      const data = addNoteInputSchema.parse(input);
      const recordedAt = now().toISOString();

      return repo.transaction(async (tx) => {
        await requireVehicle(tx, data.vehicleId);
        const event: VehicleEvent = {
          id: newId(),
          vehicleId: data.vehicleId,
          type: data.type,
          summary: data.summary,
          detail: data.detail ?? null,
          before: null,
          after: null,
          source: data.source,
          occurredAt: data.occurredAt ?? recordedAt,
          recordedAt,
        };
        await tx.appendEvent(event);
        await tx.touchVehicle(data.vehicleId, recordedAt);
        return event;
      });
    },
  };
}
