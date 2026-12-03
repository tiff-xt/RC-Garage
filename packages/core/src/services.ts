import { tidyBrand } from "./catalog";
import { partLabel } from "./parts";
import type { GarageRepository } from "./repository";
import {
  addNoteInputSchema,
  createVehicleInputSchema,
  garageDataSchema,
  installPartInputSchema,
  removePartInputSchema,
  updateEntryInputSchema,
  updateVehicleInputSchema,
  type AddNoteInput,
  type CreateVehicleInput,
  type EventSource,
  type EventType,
  type GarageData,
  type InstallPartInput,
  type RemovePartInput,
  type UpdateEntryInput,
  type UpdateVehicleInput,
  type Vehicle,
  type VehicleEvent,
} from "./schemas";
import {
  activeComponents,
  compareEventsNewestFirst,
  isEntryEditable,
  sortVehicles,
  type HistoryEntry,
  type VehicleProfile,
} from "./selectors";

export class VehicleNotFoundError extends Error {
  constructor(readonly vehicleId: string) {
    super(`Vehicle not found: ${vehicleId}`);
    this.name = "VehicleNotFoundError";
  }
}

export class PartNotFoundError extends Error {
  constructor(readonly componentId: string) {
    super(`Part not found or already removed: ${componentId}`);
    this.name = "PartNotFoundError";
  }
}

export class EntryNotFoundError extends Error {
  constructor(readonly eventId: string) {
    super(`History entry not found: ${eventId}`);
    this.name = "EntryNotFoundError";
  }
}

/** Thrown when someone tries to change an entry the app recorded itself. */
export class EntryLockedError extends Error {
  constructor(readonly eventId: string) {
    super(`History entry cannot be changed: ${eventId}`);
    this.name = "EntryLockedError";
  }
}

export interface GarageServiceOptions {
  /** Injected so tests can control time. */
  now?: () => Date;
  /** Injected so tests can control ids. */
  newId?: () => string;
}

export type GarageService = ReturnType<typeof createGarageService>;

interface FieldChange {
  summary: string;
  before: string | null;
  after: string | null;
}

/** Lists what differs between two versions of a vehicle, one line per field. */
function describeChanges(before: Vehicle, after: Vehicle): FieldChange[] {
  const changes: FieldChange[] = [];
  if (before.name !== after.name) {
    changes.push({
      summary: "Renamed the rig",
      before: before.name,
      after: after.name,
    });
  }
  if (before.type !== after.type) {
    changes.push({
      summary: "Changed type",
      before: before.type,
      after: after.type,
    });
  }
  if (before.make !== after.make) {
    changes.push({
      summary: "Changed make",
      before: before.make,
      after: after.make,
    });
  }
  if (before.model !== after.model) {
    changes.push({
      summary: "Changed model",
      before: before.model,
      after: after.model,
    });
  }
  if (before.notes !== after.notes) {
    changes.push({ summary: "Updated notes", before: null, after: null });
  }
  for (const [field, label] of [
    ["purchasedOn", "purchase date"],
    ["soldOn", "sell date"],
  ] as const) {
    const from = before[field];
    const to = after[field];
    if (from === to) continue;
    const verb = from === null ? "Set" : to === null ? "Cleared" : "Changed";
    changes.push({ summary: `${verb} ${label}`, before: from, after: to });
  }
  const specNames = new Set([
    ...Object.keys(before.specs),
    ...Object.keys(after.specs),
  ]);
  for (const name of [...specNames].sort()) {
    const from = before.specs[name] ?? null;
    const to = after.specs[name] ?? null;
    if (from === to) continue;
    const verb = from === null ? "Added" : to === null ? "Removed" : "Changed";
    changes.push({ summary: `${verb} spec: ${name}`, before: from, after: to });
  }
  return changes;
}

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

  function buildEvent(fields: {
    vehicleId: string;
    type: EventType;
    summary: string;
    detail?: string | null;
    before?: string | null;
    after?: string | null;
    source?: EventSource;
    occurredAt: string;
    recordedAt: string;
  }): VehicleEvent {
    return {
      id: newId(),
      vehicleId: fields.vehicleId,
      type: fields.type,
      summary: fields.summary,
      detail: fields.detail ?? null,
      before: fields.before ?? null,
      after: fields.after ?? null,
      source: fields.source ?? "manual",
      occurredAt: fields.occurredAt,
      recordedAt: fields.recordedAt,
      editedAt: null,
    };
  }

  async function getHistory(vehicleId: string): Promise<VehicleEvent[]> {
    const events = await repo.listEvents(vehicleId);
    return events.sort(compareEventsNewestFirst);
  }

  async function listVehicles(ownerId: string): Promise<Vehicle[]> {
    return sortVehicles(await repo.listVehicles(ownerId));
  }

  /** Loads an entry and checks that a person is allowed to change it. */
  async function requireEditableEntry(
    tx: GarageRepository,
    eventId: string,
  ): Promise<VehicleEvent> {
    const event = await tx.getEvent(eventId);
    if (!event) throw new EntryNotFoundError(eventId);
    if (!isEntryEditable(event)) throw new EntryLockedError(eventId);
    return event;
  }

  return {
    listVehicles,
    getHistory,

    async getVehicleProfile(vehicleId: string): Promise<VehicleProfile | null> {
      const vehicle = await repo.getVehicle(vehicleId);
      if (!vehicle) return null;
      const [components, history] = await Promise.all([
        repo.listComponents(vehicleId),
        getHistory(vehicleId),
      ]);
      return { vehicle, components: activeComponents(components), history };
    },

    /** Every entry across an owner's rigs, newest first. */
    async getAllHistory(ownerId: string): Promise<HistoryEntry[]> {
      const vehicles = await repo.listVehicles(ownerId);
      const perVehicle = await Promise.all(
        vehicles.map(async (vehicle) =>
          (await repo.listEvents(vehicle.id)).map((event) => ({
            ...event,
            vehicleName: vehicle.name,
          })),
        ),
      );
      return perVehicle.flat().sort(compareEventsNewestFirst);
    },

    async createVehicle(input: CreateVehicleInput): Promise<Vehicle> {
      const data = createVehicleInputSchema.parse(input);
      const timestamp = now().toISOString();
      const vehicle: Vehicle = {
        id: newId(),
        ownerId: data.ownerId,
        name: data.name,
        type: data.type,
        make: data.make ? tidyBrand(data.make) : null,
        model: data.model || null,
        notes: data.notes || null,
        specs: data.specs ?? {},
        purchasedOn: data.purchasedOn || null,
        soldOn: data.soldOn || null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await repo.transaction(async (tx) => {
        await tx.insertVehicle(vehicle);
        await tx.appendEvent(
          buildEvent({
            vehicleId: vehicle.id,
            type: "created",
            summary: `Added ${vehicle.name} to the garage`,
            occurredAt: timestamp,
            recordedAt: timestamp,
          }),
        );
      });
      return vehicle;
    },

    /**
     * Saves edits to a rig's details. Each field that actually changed gets
     * its own history entry with the old and new value.
     */
    async updateVehicle(input: UpdateVehicleInput): Promise<Vehicle> {
      const data = updateVehicleInputSchema.parse(input);
      const timestamp = now().toISOString();

      return repo.transaction(async (tx) => {
        const current = await requireVehicle(tx, data.vehicleId);
        const next: Vehicle = {
          ...current,
          name: data.name,
          type: data.type,
          make: data.make ? tidyBrand(data.make) : null,
          model: data.model || null,
          notes: data.notes || null,
          specs: data.specs ?? {},
          purchasedOn: data.purchasedOn || null,
          soldOn: data.soldOn || null,
          updatedAt: timestamp,
        };
        const changes = describeChanges(current, next);
        if (changes.length === 0) return current;

        await tx.updateVehicle(next);
        for (const change of changes) {
          await tx.appendEvent(
            buildEvent({
              vehicleId: next.id,
              type: "spec_changed",
              ...change,
              occurredAt: timestamp,
              recordedAt: timestamp,
            }),
          );
        }
        return next;
      });
    },

    /** Permanently deletes a rig with its parts and history. */
    async deleteVehicle(vehicleId: string): Promise<void> {
      await repo.transaction(async (tx) => {
        await requireVehicle(tx, vehicleId);
        await tx.deleteVehicle(vehicleId);
      });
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

        const part = {
          name: data.name,
          brand: data.brand ? tidyBrand(data.brand) : null,
        };
        await tx.insertComponent({
          id: newId(),
          vehicleId: data.vehicleId,
          slot: data.slot,
          ...part,
          installedAt: occurredAt,
          removedAt: null,
        });

        const event = buildEvent({
          vehicleId: data.vehicleId,
          type: "part_installed",
          summary: `Installed ${partLabel(part)} (${data.slot})`,
          detail: data.note,
          before: previous ? partLabel(previous) : undefined,
          after: partLabel(part),
          source: data.source,
          occurredAt,
          recordedAt,
        });
        await tx.appendEvent(event);
        await tx.touchVehicle(data.vehicleId, recordedAt);
        return event;
      });
    },

    /** Takes a part off a rig without fitting a replacement, and logs it. */
    async removePart(input: RemovePartInput): Promise<VehicleEvent> {
      const data = removePartInputSchema.parse(input);
      const recordedAt = now().toISOString();
      const occurredAt = data.occurredAt ?? recordedAt;

      return repo.transaction(async (tx) => {
        await requireVehicle(tx, data.vehicleId);
        const components = await tx.listComponents(data.vehicleId);
        const component = components.find(
          (c) => c.id === data.componentId && c.removedAt === null,
        );
        if (!component) throw new PartNotFoundError(data.componentId);

        await tx.markComponentRemoved(component.id, occurredAt);
        const event = buildEvent({
          vehicleId: data.vehicleId,
          type: "part_removed",
          summary: `Removed ${partLabel(component)} (${component.slot})`,
          detail: data.note,
          before: partLabel(component),
          source: data.source,
          occurredAt,
          recordedAt,
        });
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
        const event = buildEvent({
          vehicleId: data.vehicleId,
          type: data.type,
          summary: data.summary,
          detail: data.detail || null,
          source: data.source,
          occurredAt: data.occurredAt ?? recordedAt,
          recordedAt,
        });
        await tx.appendEvent(event);
        await tx.touchVehicle(data.vehicleId, recordedAt);
        return event;
      });
    },

    /** Corrects a note or maintenance entry. Marks it as edited. */
    async updateEntry(input: UpdateEntryInput): Promise<VehicleEvent> {
      const data = updateEntryInputSchema.parse(input);
      const editedAt = now().toISOString();

      return repo.transaction(async (tx) => {
        const current = await requireEditableEntry(tx, data.eventId);
        const next: VehicleEvent = {
          ...current,
          summary: data.summary,
          detail: data.detail || null,
          occurredAt: data.occurredAt,
          editedAt,
        };
        await tx.updateEvent(next);
        return next;
      });
    },

    /** Deletes a note or maintenance entry. */
    async deleteEntry(eventId: string): Promise<void> {
      await repo.transaction(async (tx) => {
        await requireEditableEntry(tx, eventId);
        await tx.deleteEvent(eventId);
      });
    },

    /** Everything an owner has, in the shape used for backup files. */
    async exportGarage(ownerId: string): Promise<GarageData> {
      const vehicles = await listVehicles(ownerId);
      const [components, events] = await Promise.all([
        Promise.all(vehicles.map((v) => repo.listComponents(v.id))),
        Promise.all(vehicles.map((v) => repo.listEvents(v.id))),
      ]);
      return {
        vehicles,
        components: components.flat(),
        events: events.flat().sort(compareEventsNewestFirst),
      };
    },

    /**
     * Adds the rigs from a backup file to an owner's garage. Rigs whose id
     * is already present are skipped, so importing the same file twice is
     * harmless. Returns how many rigs were added.
     */
    async importGarage(ownerId: string, input: unknown): Promise<number> {
      const data = garageDataSchema.parse(input);
      return repo.transaction(async (tx) => {
        let added = 0;
        for (const vehicle of data.vehicles) {
          if (await tx.getVehicle(vehicle.id)) continue;
          await tx.insertVehicle({ ...vehicle, ownerId });
          for (const component of data.components) {
            if (component.vehicleId === vehicle.id) {
              await tx.insertComponent(component);
            }
          }
          for (const event of data.events) {
            if (event.vehicleId === vehicle.id) await tx.appendEvent(event);
          }
          added += 1;
        }
        return added;
      });
    },
  };
}
