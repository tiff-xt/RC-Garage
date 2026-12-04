import { tidyBrand } from "./catalog";
import { partLabel } from "./parts";
import type { GarageRepository } from "./repository";
import { batterySpec, formatResistance, localDay } from "./batteries";
import { runSummary } from "./runs";
import {
  addBatteryInputSchema,
  addNoteInputSchema,
  addReminderInputSchema,
  addSpareInputSchema,
  addTodoInputSchema,
  createVehicleInputSchema,
  duplicateVehicleInputSchema,
  fitSpareInputSchema,
  garageDataSchema,
  installPartInputSchema,
  logRunInputSchema,
  maxItems,
  maxReminders,
  maxSetups,
  maxTodos,
  reminderRefSchema,
  snoozeInputSchema,
  removePartInputSchema,
  saveSetupInputSchema,
  setFavoriteInputSchema,
  setupRefSchema,
  todoRefSchema,
  toPrice,
  updateBatteryInputSchema,
  updateEntryInputSchema,
  updateSpareInputSchema,
  updateVehicleInputSchema,
  type AddBatteryInput,
  type AddNoteInput,
  type AddReminderInput,
  type AddSpareInput,
  type AddTodoInput,
  type Component,
  type CreateVehicleInput,
  type DuplicateVehicleInput,
  type EventSource,
  type EventType,
  type FitSpareInput,
  type GarageData,
  type InstallPartInput,
  type Item,
  type LogRunInput,
  type Reminder,
  type ReminderRef,
  type RemovePartInput,
  type SaveSetupInput,
  type SetFavoriteInput,
  type Setup,
  type SetupRef,
  type Todo,
  type SnoozeInput,
  type TodoRef,
  type UpdateBatteryInput,
  type UpdateEntryInput,
  type UpdateSpareInput,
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

export class ReminderNotFoundError extends Error {
  constructor(readonly reminderId: string) {
    super(`Reminder not found: ${reminderId}`);
    this.name = "ReminderNotFoundError";
  }
}

export class TodoNotFoundError extends Error {
  constructor(readonly todoId: string) {
    super(`To-do not found: ${todoId}`);
    this.name = "TodoNotFoundError";
  }
}

/** A form's resistance reading as stored: two decimals, or null when empty. */
function toResistance(value: number | "" | undefined): number | null {
  return value === "" || value === undefined
    ? null
    : Math.round(value * 100) / 100;
}

export class ItemNotFoundError extends Error {
  constructor(readonly itemId: string) {
    super(`Item not found: ${itemId}`);
    this.name = "ItemNotFoundError";
  }
}

export class SetupNotFoundError extends Error {
  constructor(readonly setupId: string) {
    super(`Setup not found: ${setupId}`);
    this.name = "SetupNotFoundError";
  }
}

/** Thrown when a list on a rig is already as long as it is allowed to be. */
export class ListFullError extends Error {
  constructor(
    readonly list: string,
    readonly limit: number,
  ) {
    super(`A rig can hold at most ${limit} ${list}.`);
    this.name = "ListFullError";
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
    ["purchasePrice", "purchase price"],
    ["soldPrice", "sale price"],
  ] as const) {
    const from = before[field];
    const to = after[field];
    if (from === to) continue;
    const verb = from === null ? "Set" : to === null ? "Cleared" : "Changed";
    changes.push({
      summary: `${verb} ${label}`,
      before: from === null ? null : String(from),
      after: to === null ? null : String(to),
    });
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

  /** Writes a line of gear history. */
  async function logGear(
    tx: GarageRepository,
    ownerId: string,
    summary: string,
    timestamp: string,
    detail: string | null = null,
    source: EventSource = "manual",
  ): Promise<void> {
    await tx.appendGearEvent({
      id: newId(),
      ownerId,
      summary,
      detail,
      source,
      occurredAt: timestamp,
      recordedAt: timestamp,
    });
  }

  const slotOf = (item: Pick<Item, "slot">) =>
    item.slot ? ` (${item.slot})` : "";

  /** Puts a part that has come off a rig into the owner's parts bin. */
  async function keepAsSpare(
    tx: GarageRepository,
    vehicle: Vehicle,
    component: Component,
    timestamp: string,
  ): Promise<void> {
    await tx.insertItem({
      id: newId(),
      ownerId: vehicle.ownerId,
      kind: "spare",
      name: component.name,
      brand: component.brand,
      price: component.price,
      notes: null,
      slot: component.slot,
      origin: vehicle.name,
      cells: null,
      capacityMah: null,
      cycles: 0,
      retiredOn: null,
      connector: null,
      cRating: null,
      internalResistance: null,
      irMeasuredOn: null,
      purchasedOn: null,
      lastUsedOn: null,
      quantity: 1,
      partNumber: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    await logGear(
      tx,
      vehicle.ownerId,
      `Kept ${partLabel(component)} (${component.slot}) in the parts bin`,
      timestamp,
      `It came off ${vehicle.name}.`,
    );
  }

  /**
   * Fits a part to a slot and writes the history entry. Whatever was in the
   * slot is marked removed, and kept in the parts bin if asked.
   */
  async function fitPart(
    tx: GarageRepository,
    fields: {
      vehicleId: string;
      slot: string;
      name: string;
      brand: string | null;
      price: number | null;
      keepReplaced: boolean;
      detail?: string | undefined;
      source: EventSource;
      occurredAt: string;
      recordedAt: string;
    },
  ): Promise<VehicleEvent> {
    const vehicle = await requireVehicle(tx, fields.vehicleId);
    const components = await tx.listComponents(fields.vehicleId);
    const previous = components.find(
      (c) => c.slot === fields.slot && c.removedAt === null,
    );
    if (previous) {
      await tx.markComponentRemoved(previous.id, fields.occurredAt);
      if (fields.keepReplaced) {
        await keepAsSpare(tx, vehicle, previous, fields.recordedAt);
      }
    }

    const part = { name: fields.name, brand: fields.brand };
    await tx.insertComponent({
      id: newId(),
      vehicleId: fields.vehicleId,
      slot: fields.slot,
      ...part,
      price: fields.price,
      installedAt: fields.occurredAt,
      removedAt: null,
    });

    const event = buildEvent({
      vehicleId: fields.vehicleId,
      type: "part_installed",
      summary: `Installed ${partLabel(part)} (${fields.slot})`,
      detail: fields.detail,
      before: previous ? partLabel(previous) : undefined,
      after: partLabel(part),
      source: fields.source,
      occurredAt: fields.occurredAt,
      recordedAt: fields.recordedAt,
    });
    await tx.appendEvent(event);
    await tx.touchVehicle(fields.vehicleId, fields.recordedAt);
    return event;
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
        purchasePrice: toPrice(data.purchasePrice),
        soldPrice: toPrice(data.soldPrice),
        favorite: false,
        reminders: [],
        todos: [],
        setups: [],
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
     * Stars or un-stars a rig. It is a display choice, not a change to the
     * rig, so it is not logged and does not count as the rig being updated.
     */
    async setFavorite(input: SetFavoriteInput): Promise<Vehicle> {
      const data = setFavoriteInputSchema.parse(input);
      return repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        const next = { ...vehicle, favorite: data.favorite };
        if (vehicle.favorite !== data.favorite) await tx.updateVehicle(next);
        return next;
      });
    },

    /**
     * Makes a second rig like an existing one, for people with several of
     * the same chassis. The copy gets the type, make, model, notes, specs,
     * setups, reminders (counting from now) and the parts fitted right now.
     * It does not get the history, photos, to-dos, dates or prices: those
     * are facts about the original, not the copy.
     */
    async duplicateVehicle(input: DuplicateVehicleInput): Promise<Vehicle> {
      const data = duplicateVehicleInputSchema.parse(input);
      const timestamp = now().toISOString();

      return repo.transaction(async (tx) => {
        const original = await requireVehicle(tx, data.vehicleId);
        const copy: Vehicle = {
          ...original,
          id: newId(),
          name: data.name ?? `${original.name.slice(0, 73)} (copy)`,
          purchasedOn: null,
          soldOn: null,
          purchasePrice: null,
          soldPrice: null,
          favorite: false,
          todos: [],
          reminders: original.reminders.map((reminder) => ({
            ...reminder,
            id: newId(),
            lastDoneAt: timestamp,
            createdAt: timestamp,
            snoozedUntil: null,
          })),
          setups: original.setups.map((setup) => ({ ...setup, id: newId() })),
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        await tx.insertVehicle(copy);
        const parts = activeComponents(await tx.listComponents(original.id));
        for (const part of parts) {
          await tx.insertComponent({
            ...part,
            id: newId(),
            vehicleId: copy.id,
            price: null,
            installedAt: timestamp,
          });
        }
        await tx.appendEvent(
          buildEvent({
            vehicleId: copy.id,
            type: "created",
            summary: `Added ${copy.name} to the garage`,
            detail: `Copied from ${original.name}${parts.length > 0 ? `, with its ${parts.length === 1 ? "part" : `${parts.length} parts`}` : ""}.`,
            occurredAt: timestamp,
            recordedAt: timestamp,
          }),
        );
        return copy;
      });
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
          purchasePrice: toPrice(data.purchasePrice),
          soldPrice: toPrice(data.soldPrice),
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

      return repo.transaction((tx) =>
        fitPart(tx, {
          vehicleId: data.vehicleId,
          slot: data.slot,
          name: data.name,
          brand: data.brand ? tidyBrand(data.brand) : null,
          price: toPrice(data.price),
          keepReplaced: data.keepReplaced,
          detail: data.note,
          source: data.source,
          occurredAt,
          recordedAt,
        }),
      );
    },

    /** Takes a part off a rig without fitting a replacement, and logs it. */
    async removePart(input: RemovePartInput): Promise<VehicleEvent> {
      const data = removePartInputSchema.parse(input);
      const recordedAt = now().toISOString();
      const occurredAt = data.occurredAt ?? recordedAt;

      return repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        const components = await tx.listComponents(data.vehicleId);
        const component = components.find(
          (c) => c.id === data.componentId && c.removedAt === null,
        );
        if (!component) throw new PartNotFoundError(data.componentId);

        await tx.markComponentRemoved(component.id, occurredAt);
        if (data.keep) await keepAsSpare(tx, vehicle, component, recordedAt);
        const event = buildEvent({
          vehicleId: data.vehicleId,
          type: "part_removed",
          summary: `Removed ${partLabel(component)} (${component.slot})`,
          detail:
            [data.note, data.keep ? "Kept in the parts bin." : ""]
              .filter(Boolean)
              .join(" ") || undefined,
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

    /** Adds a spare straight to the parts bin, such as one bought ahead. */
    async addSpare(input: AddSpareInput): Promise<Item> {
      const data = addSpareInputSchema.parse(input);
      const timestamp = now().toISOString();

      return repo.transaction(async (tx) => {
        const existing = await tx.listItems(data.ownerId);
        if (existing.length >= maxItems) {
          throw new ListFullError("spares and batteries", maxItems);
        }
        const item: Item = {
          id: newId(),
          ownerId: data.ownerId,
          kind: "spare",
          name: data.name,
          brand: data.brand ? tidyBrand(data.brand) : null,
          price: toPrice(data.price),
          notes: data.notes || null,
          slot: data.slot,
          origin: null,
          cells: null,
          capacityMah: null,
          cycles: 0,
          retiredOn: null,
          connector: null,
          cRating: null,
          internalResistance: null,
          irMeasuredOn: null,
          purchasedOn: data.purchasedOn || null,
          lastUsedOn: null,
          quantity: data.quantity || 1,
          partNumber: data.partNumber || null,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        await tx.insertItem(item);
        await logGear(
          tx,
          item.ownerId,
          `Added ${item.quantity > 1 ? `${item.quantity} x ` : ""}${partLabel(item)}${slotOf(item)} to the parts bin`,
          timestamp,
          item.price === null
            ? null
            : `Cost ${item.price.toFixed(2)}${item.quantity > 1 ? " each" : ""}.`,
        );
        return item;
      });
    },

    /** Saves edits to a spare, such as how many are left. */
    async updateSpare(input: UpdateSpareInput): Promise<Item> {
      const data = updateSpareInputSchema.parse(input);
      const timestamp = now().toISOString();

      return repo.transaction(async (tx) => {
        const current = await tx.getItem(data.itemId);
        if (current?.kind !== "spare") throw new ItemNotFoundError(data.itemId);
        const next: Item = {
          ...current,
          slot: data.slot,
          name: data.name,
          brand: data.brand ? tidyBrand(data.brand) : null,
          price: toPrice(data.price),
          quantity: data.quantity || 1,
          partNumber: data.partNumber || null,
          purchasedOn: data.purchasedOn || null,
          notes: data.notes || null,
          updatedAt: timestamp,
        };
        await tx.updateItem(next);
        await logGear(
          tx,
          next.ownerId,
          `Edited ${partLabel(next)}${slotOf(next)} in the parts bin`,
          timestamp,
          current.quantity === next.quantity
            ? null
            : `Quantity changed from ${current.quantity} to ${next.quantity}.`,
        );
        return next;
      });
    },

    /**
     * Takes a spare out of the parts bin and fits it to a rig. A spare that
     * came off another rig keeps its history there: its price was counted
     * on that rig, so it is not counted again on this one.
     */
    async fitSpare(input: FitSpareInput): Promise<VehicleEvent> {
      const data = fitSpareInputSchema.parse(input);
      const recordedAt = now().toISOString();

      return repo.transaction(async (tx) => {
        const item = await tx.getItem(data.itemId);
        if (item?.kind !== "spare") throw new ItemNotFoundError(data.itemId);
        const event = await fitPart(tx, {
          vehicleId: data.vehicleId,
          slot: item.slot || "part",
          name: item.name,
          brand: item.brand,
          price: item.origin === null ? item.price : null,
          keepReplaced: data.keepReplaced,
          detail: item.origin
            ? `From the parts bin. It came off ${item.origin}.`
            : "From the parts bin.",
          source: data.source,
          occurredAt: data.occurredAt ?? recordedAt,
          recordedAt,
        });
        // Fitting uses one. Any others stay in the bin.
        if (item.quantity > 1) {
          await tx.updateItem({
            ...item,
            quantity: item.quantity - 1,
            updatedAt: recordedAt,
          });
        } else {
          await tx.deleteItem(item.id);
        }
        const rig = await requireVehicle(tx, data.vehicleId);
        await logGear(
          tx,
          item.ownerId,
          `Fitted ${partLabel(item)}${slotOf(item)} to ${rig.name}`,
          recordedAt,
          item.quantity > 1
            ? `From the parts bin. ${item.quantity - 1} left.`
            : "From the parts bin.",
          data.source,
        );
        return event;
      });
    },

    /** Removes all of an owner's gear history, for "delete all my data". */
    async clearGearHistory(ownerId: string): Promise<void> {
      await repo.deleteGearEvents(ownerId);
    },

    /** Removes a spare or a battery for good, for one sold or thrown out. */
    async deleteItem(itemId: string): Promise<void> {
      const timestamp = now().toISOString();
      await repo.transaction(async (tx) => {
        const item = await tx.getItem(itemId);
        if (!item) throw new ItemNotFoundError(itemId);
        await tx.deleteItem(itemId);
        await logGear(
          tx,
          item.ownerId,
          item.kind === "battery"
            ? `Deleted the battery ${item.name}`
            : `Deleted ${partLabel(item)}${slotOf(item)} from the parts bin`,
          timestamp,
          item.kind === "battery"
            ? `It had ${item.cycles === 1 ? "1 cycle" : `${item.cycles} cycles`}.`
            : null,
        );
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

    /**
     * Records that the rig was run, with how many packs. Run entries are what
     * the run count and the maintenance reminders are worked out from.
     */
    async logRun(input: LogRunInput): Promise<VehicleEvent> {
      const data = logRunInputSchema.parse(input);
      const recordedAt = now().toISOString();

      return repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        const batteries: Item[] = [];
        for (const batteryId of new Set(data.batteryIds)) {
          const battery = await tx.getItem(batteryId);
          if (battery?.kind !== "battery") {
            throw new ItemNotFoundError(batteryId);
          }
          batteries.push(battery);
        }
        // Naming three batteries means at least three packs were run.
        const packs = Math.max(data.packs, batteries.length);
        const used = batteries.map((battery) => battery.name).join(", ");
        const event = buildEvent({
          vehicleId: data.vehicleId,
          type: "run",
          summary: runSummary(vehicle.type, packs),
          detail:
            [data.note, used ? `Batteries: ${used}.` : ""]
              .filter(Boolean)
              .join(" ") || null,
          after: String(packs),
          source: data.source,
          occurredAt: data.occurredAt ?? recordedAt,
          recordedAt,
        });
        await tx.appendEvent(event);
        await tx.touchVehicle(data.vehicleId, recordedAt);
        for (const battery of batteries) {
          const usedOn = localDay(event.occurredAt);
          await tx.updateItem({
            ...battery,
            cycles: battery.cycles + 1,
            // A run logged for an earlier day does not move the date back.
            lastUsedOn:
              battery.lastUsedOn !== null && battery.lastUsedOn > usedOn
                ? battery.lastUsedOn
                : usedOn,
            updatedAt: recordedAt,
          });
        }
        return event;
      });
    },

    /** Adds a battery pack to the owner's gear. */
    async addBattery(input: AddBatteryInput): Promise<Item> {
      const data = addBatteryInputSchema.parse(input);
      const timestamp = now().toISOString();
      const today = localDay(timestamp);
      const resistance = toResistance(data.internalResistance);

      return repo.transaction(async (tx) => {
        const existing = await tx.listItems(data.ownerId);
        if (existing.length >= maxItems) {
          throw new ListFullError("spares and batteries", maxItems);
        }
        const battery: Item = {
          id: newId(),
          ownerId: data.ownerId,
          kind: "battery",
          name: data.name,
          brand: data.brand ? tidyBrand(data.brand) : null,
          price: toPrice(data.price),
          notes: data.notes || null,
          slot: null,
          origin: null,
          cells: data.cells || null,
          capacityMah: data.capacityMah || null,
          cycles: data.cycles || 0,
          retiredOn: data.retired ? today : null,
          connector: data.connector || null,
          cRating: data.cRating || null,
          internalResistance: resistance,
          irMeasuredOn: resistance === null ? null : today,
          purchasedOn: data.purchasedOn || null,
          lastUsedOn: null,
          quantity: 1,
          partNumber: null,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        await tx.insertItem(battery);
        await logGear(
          tx,
          battery.ownerId,
          `Added the battery ${battery.name}`,
          timestamp,
          batterySpec(battery) || null,
        );
        return battery;
      });
    },

    /** Saves edits to a battery, including retiring it or bringing it back. */
    async updateBattery(input: UpdateBatteryInput): Promise<Item> {
      const data = updateBatteryInputSchema.parse(input);
      const timestamp = now().toISOString();
      const today = localDay(timestamp);
      const resistance = toResistance(data.internalResistance);

      return repo.transaction(async (tx) => {
        const current = await tx.getItem(data.itemId);
        if (current?.kind !== "battery") {
          throw new ItemNotFoundError(data.itemId);
        }
        const next: Item = {
          ...current,
          name: data.name,
          brand: data.brand ? tidyBrand(data.brand) : null,
          price: toPrice(data.price),
          notes: data.notes || null,
          cells: data.cells || null,
          capacityMah: data.capacityMah || null,
          cycles: data.cycles || 0,
          retiredOn: data.retired ? (current.retiredOn ?? today) : null,
          connector: data.connector || null,
          cRating: data.cRating || null,
          internalResistance: resistance,
          // A new reading is dated today. An unchanged one keeps its date.
          irMeasuredOn:
            resistance === null
              ? null
              : resistance === current.internalResistance
                ? current.irMeasuredOn
                : today,
          purchasedOn: data.purchasedOn || null,
          updatedAt: timestamp,
        };
        await tx.updateItem(next);
        const wasRetired = current.retiredOn !== null;
        const isNowRetired = next.retiredOn !== null;
        await logGear(
          tx,
          next.ownerId,
          wasRetired === isNowRetired
            ? `Edited the battery ${next.name}`
            : isNowRetired
              ? `Retired the battery ${next.name}`
              : `Brought the battery ${next.name} back into use`,
          timestamp,
          [
            current.name === next.name ? "" : `Renamed from ${current.name}.`,
            current.cycles === next.cycles
              ? ""
              : `Cycles set from ${current.cycles} to ${next.cycles}.`,
            next.internalResistance === null ||
            next.internalResistance === current.internalResistance
              ? ""
              : current.internalResistance === null
                ? `Internal resistance measured at ${formatResistance(next.internalResistance)}.`
                : `Internal resistance went from ${formatResistance(current.internalResistance)} to ${formatResistance(next.internalResistance)}.`,
            isNowRetired && !wasRetired
              ? `At ${next.cycles === 1 ? "1 cycle" : `${next.cycles} cycles`}.`
              : "",
          ]
            .filter(Boolean)
            .join(" ") || null,
        );
        return next;
      });
    },

    /** Adds one cycle to a battery, for a charge used outside a logged run. */
    async addBatteryCycle(itemId: string): Promise<Item> {
      const timestamp = now().toISOString();
      return repo.transaction(async (tx) => {
        const current = await tx.getItem(itemId);
        if (current?.kind !== "battery") throw new ItemNotFoundError(itemId);
        const next = {
          ...current,
          cycles: current.cycles + 1,
          lastUsedOn: localDay(timestamp),
          updatedAt: timestamp,
        };
        await tx.updateItem(next);
        return next;
      });
    },

    /** Adds a maintenance reminder to a rig, counting from now. */
    async addReminder(input: AddReminderInput): Promise<Reminder> {
      const data = addReminderInputSchema.parse(input);
      const timestamp = now().toISOString();

      return repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        if (vehicle.reminders.length >= maxReminders) {
          throw new ListFullError("reminders", maxReminders);
        }
        const reminder: Reminder = {
          id: newId(),
          title: data.title,
          everyRuns: data.everyRuns ?? null,
          everyDays: data.everyDays ?? null,
          lastDoneAt: timestamp,
          createdAt: timestamp,
          snoozedUntil: null,
        };
        await tx.updateVehicle({
          ...vehicle,
          reminders: [...vehicle.reminders, reminder],
          updatedAt: timestamp,
        });
        return reminder;
      });
    },

    /**
     * Marks a reminder's job as done: writes a maintenance entry to the
     * history and starts the reminder counting again from now.
     */
    async completeReminder(input: ReminderRef): Promise<VehicleEvent> {
      const data = reminderRefSchema.parse(input);
      const timestamp = now().toISOString();

      return repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        const reminder = vehicle.reminders.find(
          (r) => r.id === data.reminderId,
        );
        if (!reminder) throw new ReminderNotFoundError(data.reminderId);
        await tx.updateVehicle({
          ...vehicle,
          reminders: vehicle.reminders.map((r) =>
            r.id === reminder.id
              ? { ...r, lastDoneAt: timestamp, snoozedUntil: null }
              : r,
          ),
          updatedAt: timestamp,
        });
        const event = buildEvent({
          vehicleId: vehicle.id,
          type: "maintenance",
          summary: reminder.title,
          occurredAt: timestamp,
          recordedAt: timestamp,
        });
        await tx.appendEvent(event);
        return event;
      });
    },

    /** Removes a reminder. The history it produced stays. */
    async deleteReminder(input: ReminderRef): Promise<void> {
      const data = reminderRefSchema.parse(input);
      const timestamp = now().toISOString();

      await repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        if (!vehicle.reminders.some((r) => r.id === data.reminderId)) {
          throw new ReminderNotFoundError(data.reminderId);
        }
        await tx.updateVehicle({
          ...vehicle,
          reminders: vehicle.reminders.filter((r) => r.id !== data.reminderId),
          updatedAt: timestamp,
        });
      });
    },

    /** Saves the rig's specs as they are now under a name. */
    async saveSetup(input: SaveSetupInput): Promise<Setup> {
      const data = saveSetupInputSchema.parse(input);
      const timestamp = now().toISOString();

      return repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        if (vehicle.setups.length >= maxSetups) {
          throw new ListFullError("setups", maxSetups);
        }
        const setup: Setup = {
          id: newId(),
          name: data.name,
          notes: data.notes?.trim() || null,
          specs: { ...vehicle.specs },
          savedAt: timestamp,
        };
        await tx.updateVehicle({
          ...vehicle,
          setups: [...vehicle.setups, setup],
          updatedAt: timestamp,
        });
        return setup;
      });
    },

    /**
     * Puts a saved setup's specs back on the rig. Each spec that changes is
     * logged, with a note saying which setup they came from. Returns how
     * many specs changed.
     */
    async applySetup(input: SetupRef): Promise<number> {
      const data = setupRefSchema.parse(input);
      const timestamp = now().toISOString();

      return repo.transaction(async (tx) => {
        const current = await requireVehicle(tx, data.vehicleId);
        const setup = current.setups.find((s) => s.id === data.setupId);
        if (!setup) throw new SetupNotFoundError(data.setupId);
        const next: Vehicle = {
          ...current,
          specs: { ...setup.specs },
          updatedAt: timestamp,
        };
        const changes = describeChanges(current, next);
        if (changes.length === 0) return 0;

        await tx.updateVehicle(next);
        for (const change of changes) {
          await tx.appendEvent(
            buildEvent({
              vehicleId: next.id,
              type: "spec_changed",
              ...change,
              detail: `Went back to the setup “${setup.name}”.`,
              occurredAt: timestamp,
              recordedAt: timestamp,
            }),
          );
        }
        return changes.length;
      });
    },

    async deleteSetup(input: SetupRef): Promise<void> {
      const data = setupRefSchema.parse(input);
      const timestamp = now().toISOString();

      await repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        if (!vehicle.setups.some((s) => s.id === data.setupId)) {
          throw new SetupNotFoundError(data.setupId);
        }
        await tx.updateVehicle({
          ...vehicle,
          setups: vehicle.setups.filter((s) => s.id !== data.setupId),
          updatedAt: timestamp,
        });
      });
    },

    /** Adds a line to a rig's to-do list. To-dos are not part of the history. */
    async addTodo(input: AddTodoInput): Promise<Todo> {
      const data = addTodoInputSchema.parse(input);
      const timestamp = now().toISOString();

      return repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        if (vehicle.todos.length >= maxTodos) {
          throw new ListFullError("to-dos", maxTodos);
        }
        const todo: Todo = {
          id: newId(),
          text: data.text,
          done: false,
          createdAt: timestamp,
          doneAt: null,
          snoozedUntil: null,
        };
        await tx.updateVehicle({
          ...vehicle,
          todos: [...vehicle.todos, todo],
          updatedAt: timestamp,
        });
        return todo;
      });
    },

    /** Ticks a to-do off, or un-ticks it. Returns it as it now stands. */
    async toggleTodo(input: TodoRef): Promise<Todo> {
      const data = todoRefSchema.parse(input);
      const timestamp = now().toISOString();

      return repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        const current = vehicle.todos.find((t) => t.id === data.todoId);
        if (!current) throw new TodoNotFoundError(data.todoId);
        const next: Todo = {
          ...current,
          done: !current.done,
          doneAt: current.done ? null : timestamp,
          snoozedUntil: null,
        };
        await tx.updateVehicle({
          ...vehicle,
          todos: vehicle.todos.map((t) => (t.id === next.id ? next : t)),
          updatedAt: timestamp,
        });
        return next;
      });
    },

    /**
     * Puts a reminder or a to-do off until a day, so it stops counting as
     * needing attention before then. Null brings it straight back.
     */
    async snooze(input: SnoozeInput): Promise<void> {
      const data = snoozeInputSchema.parse(input);
      const timestamp = now().toISOString();

      await repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        if (data.reminderId !== undefined) {
          if (!vehicle.reminders.some((r) => r.id === data.reminderId)) {
            throw new ReminderNotFoundError(data.reminderId);
          }
          await tx.updateVehicle({
            ...vehicle,
            reminders: vehicle.reminders.map((r) =>
              r.id === data.reminderId ? { ...r, snoozedUntil: data.until } : r,
            ),
            updatedAt: timestamp,
          });
          return;
        }
        if (
          data.todoId === undefined ||
          !vehicle.todos.some((t) => t.id === data.todoId)
        ) {
          throw new TodoNotFoundError(data.todoId ?? "");
        }
        await tx.updateVehicle({
          ...vehicle,
          todos: vehicle.todos.map((t) =>
            t.id === data.todoId ? { ...t, snoozedUntil: data.until } : t,
          ),
          updatedAt: timestamp,
        });
      });
    },

    async deleteTodo(input: TodoRef): Promise<void> {
      const data = todoRefSchema.parse(input);
      const timestamp = now().toISOString();

      await repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, data.vehicleId);
        if (!vehicle.todos.some((t) => t.id === data.todoId)) {
          throw new TodoNotFoundError(data.todoId);
        }
        await tx.updateVehicle({
          ...vehicle,
          todos: vehicle.todos.filter((t) => t.id !== data.todoId),
          updatedAt: timestamp,
        });
      });
    },

    /** Deletes every ticked-off to-do on a rig. Returns how many went. */
    async clearDoneTodos(vehicleId: string): Promise<number> {
      const timestamp = now().toISOString();
      return repo.transaction(async (tx) => {
        const vehicle = await requireVehicle(tx, vehicleId);
        const open = vehicle.todos.filter((t) => !t.done);
        const cleared = vehicle.todos.length - open.length;
        if (cleared > 0) {
          await tx.updateVehicle({
            ...vehicle,
            todos: open,
            updatedAt: timestamp,
          });
        }
        return cleared;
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
      const [components, events, items, gearEvents] = await Promise.all([
        Promise.all(vehicles.map((v) => repo.listComponents(v.id))),
        Promise.all(vehicles.map((v) => repo.listEvents(v.id))),
        repo.listItems(ownerId),
        repo.listGearEvents(ownerId),
      ]);
      return {
        vehicles,
        components: components.flat(),
        events: events.flat().sort(compareEventsNewestFirst),
        items,
        gearEvents,
      };
    },

    /**
     * Adds the rigs from a backup file to an owner's garage. Rigs whose id
     * is already present are skipped, so importing the same file twice is
     * harmless. Spares and batteries in the file are added the same way.
     * Returns how many rigs were added.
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
        // Spares and batteries come along too. Ones already here are skipped.
        for (const item of data.items) {
          if (await tx.getItem(item.id)) continue;
          await tx.insertItem({ ...item, ownerId });
        }
        const known = new Set(
          (await tx.listGearEvents(ownerId)).map((event) => event.id),
        );
        for (const event of data.gearEvents) {
          if (!known.has(event.id)) {
            await tx.appendGearEvent({ ...event, ownerId });
          }
        }
        return added;
      });
    },
  };
}
