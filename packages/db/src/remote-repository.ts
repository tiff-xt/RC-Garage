import {
  componentSchema,
  gearEventSchema,
  itemSchema,
  vehicleEventSchema,
  vehicleSchema,
  type Component,
  type GarageData,
  type GarageRepository,
  type GearEvent,
  type Item,
  type Vehicle,
  type VehicleEvent,
} from "@rc-fleets/core";
import { z } from "zod";

/** Tables the garage repository reads. */
export type GarageTable =
  | "vehicles"
  | "components"
  | "vehicle_events"
  | "inventory_items"
  | "gear_events";

/** One change in a batch sent to the `apply_garage_ops` database function. */
export interface GarageOp {
  op:
    | "insert_vehicle"
    | "update_vehicle"
    | "touch_vehicle"
    | "delete_vehicle"
    | "insert_component"
    | "remove_component"
    | "insert_event"
    | "update_event"
    | "delete_event"
    | "insert_item"
    | "update_item"
    | "delete_item"
    | "insert_gear_event"
    | "delete_gear_events";
  data: Record<string, unknown>;
}

/**
 * Thrown when a save did not go through. `retryable` is true when the
 * database was never reached or was briefly unavailable, so the same save
 * is worth sending again later. It is false when the database looked at the
 * save and refused it, which sending again will not fix.
 */
export class SaveError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "SaveError";
  }
}

/**
 * The two things the repository needs from a database connection. Supabase
 * provides it in the app; tests provide it with an in-process Postgres.
 * Access rules in the database decide which rows the caller can touch.
 */
export interface GarageBackend {
  /** Rows of a table where every listed column equals the given value. */
  select(
    table: GarageTable,
    where?: Record<string, string>,
  ): Promise<unknown[]>;
  /** Applies every change in the batch, or none of them. */
  applyOps(ops: GarageOp[]): Promise<void>;
}

// Postgres timestamps arrive as text with an offset, or as Date objects.
// Either way they are normalised to the ISO form the rest of the app uses.
const timestamp = z
  .union([z.string(), z.date()])
  .transform((value) => new Date(value).toISOString());

// A date column arrives as "2026-12-02", or as a Date at midnight UTC.
// The column is missing until 0004_rig_dates.sql has been run.
const day = z
  .union([z.string(), z.date()])
  .nullish()
  .transform((value) =>
    value == null
      ? null
      : (typeof value === "string" ? value : value.toISOString()).slice(0, 10),
  );

// A money column arrives as a number or as text such as "89.99". It is
// missing until the prices migration has been applied.
const money = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((value) => (value == null ? null : Number(value)));

const vehicleRow = z
  .object({
    id: z.string(),
    owner_id: z.string(),
    name: z.string(),
    type: z.string(),
    make: z.string().nullable(),
    model: z.string().nullable(),
    notes: z.string().nullable(),
    specs: z.record(z.string(), z.string()),
    purchased_on: day,
    sold_on: day,
    purchase_price: money,
    sold_price: money,
    favorite: z.boolean().nullish(),
    // Missing until the runs and reminders migration has been applied.
    reminders: z.unknown().nullish(),
    todos: z.unknown().nullish(),
    setups: z.unknown().nullish(),
    created_at: timestamp,
    updated_at: timestamp,
  })
  .transform((row) =>
    vehicleSchema.parse({
      id: row.id,
      ownerId: row.owner_id,
      name: row.name,
      type: row.type,
      make: row.make,
      model: row.model,
      notes: row.notes,
      specs: row.specs,
      purchasedOn: row.purchased_on,
      soldOn: row.sold_on,
      purchasePrice: row.purchase_price,
      soldPrice: row.sold_price,
      favorite: row.favorite ?? false,
      reminders: row.reminders ?? [],
      todos: row.todos ?? [],
      setups: row.setups ?? [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }),
  );

const componentRow = z
  .object({
    id: z.string(),
    vehicle_id: z.string(),
    slot: z.string(),
    name: z.string(),
    // Missing until the part brands migration has been applied.
    brand: z.string().nullish(),
    price: money,
    installed_at: timestamp,
    removed_at: timestamp.nullable(),
  })
  .transform((row) =>
    componentSchema.parse({
      id: row.id,
      vehicleId: row.vehicle_id,
      slot: row.slot,
      name: row.name,
      brand: row.brand ?? null,
      price: row.price,
      installedAt: row.installed_at,
      removedAt: row.removed_at,
    }),
  );

const eventRow = z
  .object({
    id: z.string(),
    vehicle_id: z.string(),
    type: z.string(),
    summary: z.string(),
    detail: z.string().nullable(),
    before: z.string().nullable(),
    after: z.string().nullable(),
    source: z.string(),
    occurred_at: timestamp,
    recorded_at: timestamp,
    edited_at: timestamp.nullable(),
  })
  .transform((row) =>
    vehicleEventSchema.parse({
      id: row.id,
      vehicleId: row.vehicle_id,
      type: row.type,
      summary: row.summary,
      detail: row.detail,
      before: row.before,
      after: row.after,
      source: row.source,
      occurredAt: row.occurred_at,
      recordedAt: row.recorded_at,
      editedAt: row.edited_at,
    }),
  );

const itemRow = z
  .object({
    id: z.string(),
    owner_id: z.string(),
    kind: z.string(),
    name: z.string(),
    brand: z.string().nullable(),
    price: money,
    notes: z.string().nullable(),
    slot: z.string().nullable(),
    origin: z.string().nullable(),
    cells: z.number().nullable(),
    capacity_mah: z.number().nullable(),
    cycles: z.number(),
    retired_on: day,
    // Missing until the gear fields migration has been applied.
    connector: z.string().nullish(),
    c_rating: z.number().nullish(),
    internal_resistance: money,
    ir_measured_on: day.nullish(),
    purchased_on: day.nullish(),
    last_used_on: day.nullish(),
    quantity: z.number().nullish(),
    part_number: z.string().nullish(),
    created_at: timestamp,
    updated_at: timestamp,
  })
  .transform((row) =>
    itemSchema.parse({
      id: row.id,
      ownerId: row.owner_id,
      kind: row.kind,
      name: row.name,
      brand: row.brand,
      price: row.price,
      notes: row.notes,
      slot: row.slot,
      origin: row.origin,
      cells: row.cells,
      capacityMah: row.capacity_mah,
      cycles: row.cycles,
      retiredOn: row.retired_on,
      connector: row.connector ?? null,
      cRating: row.c_rating ?? null,
      internalResistance: row.internal_resistance,
      irMeasuredOn: row.ir_measured_on ?? null,
      purchasedOn: row.purchased_on ?? null,
      lastUsedOn: row.last_used_on ?? null,
      quantity: row.quantity ?? 1,
      partNumber: row.part_number ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }),
  );

/** The columns of an item that a save sends, apart from its id and owner. */
function itemColumns(item: Item): Record<string, unknown> {
  return {
    kind: item.kind,
    name: item.name,
    brand: item.brand,
    price: item.price,
    notes: item.notes,
    slot: item.slot,
    origin: item.origin,
    cells: item.cells,
    capacity_mah: item.capacityMah,
    cycles: item.cycles,
    retired_on: item.retiredOn,
    connector: item.connector,
    c_rating: item.cRating,
    internal_resistance: item.internalResistance,
    ir_measured_on: item.irMeasuredOn,
    purchased_on: item.purchasedOn,
    last_used_on: item.lastUsedOn,
    quantity: item.quantity,
    part_number: item.partNumber,
    updated_at: item.updatedAt,
  };
}

const gearEventRow = z
  .object({
    id: z.string(),
    owner_id: z.string(),
    summary: z.string(),
    detail: z.string().nullable(),
    source: z.string(),
    occurred_at: timestamp,
    recorded_at: timestamp,
  })
  .transform((row) =>
    gearEventSchema.parse({
      id: row.id,
      ownerId: row.owner_id,
      summary: row.summary,
      detail: row.detail,
      source: row.source,
      occurredAt: row.occurred_at,
      recordedAt: row.recorded_at,
    }),
  );

const vehicleRows = z.array(vehicleRow);
const itemRows = z.array(itemRow);
const gearEventRows = z.array(gearEventRow);
const componentRows = z.array(componentRow);
const eventRows = z.array(eventRow);

/**
 * Garage storage in a remote Postgres database, for signed-in people.
 *
 * Reads go straight to the database. Writes made inside `transaction` are
 * collected and sent as one batch when the work finishes, and the database
 * applies the batch as a single unit. If the work throws, nothing is sent.
 * This relies on services reading before they write within a transaction,
 * which they all do.
 */
export class RemoteGarageRepository implements GarageRepository {
  constructor(
    private readonly backend: GarageBackend,
    private readonly pending: GarageOp[] | null = null,
  ) {}

  /** Everything the caller is allowed to see, in five queries. */
  async loadAll(): Promise<GarageData> {
    const [vehicles, components, events, items, gear] = await Promise.all([
      this.backend.select("vehicles"),
      this.backend.select("components"),
      this.backend.select("vehicle_events"),
      // The table is missing until the parts bin migration has been
      // applied. The rest of the garage must still load without it.
      this.backend.select("inventory_items").catch(() => []),
      this.backend.select("gear_events").catch(() => []),
    ]);
    return {
      vehicles: vehicleRows.parse(vehicles),
      components: componentRows.parse(components),
      events: eventRows.parse(events),
      items: itemRows.parse(items),
      gearEvents: gearEventRows.parse(gear),
    };
  }

  private async write(op: GarageOp): Promise<void> {
    if (this.pending) this.pending.push(op);
    else await this.backend.applyOps([op]);
  }

  async listVehicles(ownerId: string): Promise<Vehicle[]> {
    return vehicleRows.parse(
      await this.backend.select("vehicles", { owner_id: ownerId }),
    );
  }

  async getVehicle(id: string): Promise<Vehicle | null> {
    const rows = vehicleRows.parse(
      await this.backend.select("vehicles", { id }),
    );
    return rows[0] ?? null;
  }

  insertVehicle(vehicle: Vehicle): Promise<void> {
    return this.write({
      op: "insert_vehicle",
      data: {
        id: vehicle.id,
        name: vehicle.name,
        type: vehicle.type,
        make: vehicle.make,
        model: vehicle.model,
        notes: vehicle.notes,
        specs: vehicle.specs,
        purchased_on: vehicle.purchasedOn,
        sold_on: vehicle.soldOn,
        purchase_price: vehicle.purchasePrice,
        sold_price: vehicle.soldPrice,
        favorite: vehicle.favorite,
        reminders: vehicle.reminders,
        todos: vehicle.todos,
        setups: vehicle.setups,
        created_at: vehicle.createdAt,
        updated_at: vehicle.updatedAt,
      },
    });
  }

  updateVehicle(vehicle: Vehicle): Promise<void> {
    return this.write({
      op: "update_vehicle",
      data: {
        id: vehicle.id,
        name: vehicle.name,
        type: vehicle.type,
        make: vehicle.make,
        model: vehicle.model,
        notes: vehicle.notes,
        specs: vehicle.specs,
        purchased_on: vehicle.purchasedOn,
        sold_on: vehicle.soldOn,
        purchase_price: vehicle.purchasePrice,
        sold_price: vehicle.soldPrice,
        favorite: vehicle.favorite,
        reminders: vehicle.reminders,
        todos: vehicle.todos,
        setups: vehicle.setups,
        updated_at: vehicle.updatedAt,
      },
    });
  }

  touchVehicle(id: string, updatedAt: string): Promise<void> {
    return this.write({
      op: "touch_vehicle",
      data: { id, updated_at: updatedAt },
    });
  }

  deleteVehicle(id: string): Promise<void> {
    return this.write({ op: "delete_vehicle", data: { id } });
  }

  async listComponents(vehicleId: string): Promise<Component[]> {
    return componentRows.parse(
      await this.backend.select("components", { vehicle_id: vehicleId }),
    );
  }

  insertComponent(component: Component): Promise<void> {
    return this.write({
      op: "insert_component",
      data: {
        id: component.id,
        vehicle_id: component.vehicleId,
        slot: component.slot,
        name: component.name,
        brand: component.brand,
        price: component.price,
        installed_at: component.installedAt,
        removed_at: component.removedAt,
      },
    });
  }

  markComponentRemoved(id: string, removedAt: string): Promise<void> {
    return this.write({
      op: "remove_component",
      data: { id, removed_at: removedAt },
    });
  }

  async listEvents(vehicleId: string): Promise<VehicleEvent[]> {
    return eventRows.parse(
      await this.backend.select("vehicle_events", { vehicle_id: vehicleId }),
    );
  }

  async getEvent(id: string): Promise<VehicleEvent | null> {
    const rows = eventRows.parse(
      await this.backend.select("vehicle_events", { id }),
    );
    return rows[0] ?? null;
  }

  appendEvent(event: VehicleEvent): Promise<void> {
    return this.write({
      op: "insert_event",
      data: {
        id: event.id,
        vehicle_id: event.vehicleId,
        type: event.type,
        summary: event.summary,
        detail: event.detail,
        before: event.before,
        after: event.after,
        source: event.source,
        occurred_at: event.occurredAt,
        recorded_at: event.recordedAt,
        edited_at: event.editedAt,
      },
    });
  }

  updateEvent(event: VehicleEvent): Promise<void> {
    return this.write({
      op: "update_event",
      data: {
        id: event.id,
        summary: event.summary,
        detail: event.detail,
        occurred_at: event.occurredAt,
        edited_at: event.editedAt,
      },
    });
  }

  deleteEvent(id: string): Promise<void> {
    return this.write({ op: "delete_event", data: { id } });
  }

  async listItems(ownerId: string): Promise<Item[]> {
    return itemRows.parse(
      await this.backend.select("inventory_items", { owner_id: ownerId }),
    );
  }

  async getItem(id: string): Promise<Item | null> {
    const rows = itemRows.parse(
      await this.backend.select("inventory_items", { id }),
    );
    return rows[0] ?? null;
  }

  insertItem(item: Item): Promise<void> {
    return this.write({
      op: "insert_item",
      data: { id: item.id, created_at: item.createdAt, ...itemColumns(item) },
    });
  }

  updateItem(item: Item): Promise<void> {
    return this.write({
      op: "update_item",
      data: { id: item.id, ...itemColumns(item) },
    });
  }

  deleteItem(id: string): Promise<void> {
    return this.write({ op: "delete_item", data: { id } });
  }

  async listGearEvents(ownerId: string): Promise<GearEvent[]> {
    return gearEventRows.parse(
      await this.backend.select("gear_events", { owner_id: ownerId }),
    );
  }

  appendGearEvent(event: GearEvent): Promise<void> {
    return this.write({
      op: "insert_gear_event",
      data: {
        id: event.id,
        summary: event.summary,
        detail: event.detail,
        source: event.source,
        occurred_at: event.occurredAt,
        recorded_at: event.recordedAt,
      },
    });
  }

  deleteGearEvents(): Promise<void> {
    // The database only ever deletes the signed-in person's own.
    return this.write({ op: "delete_gear_events", data: {} });
  }

  async transaction<T>(work: (tx: GarageRepository) => Promise<T>): Promise<T> {
    // Already collecting: join the batch that is in progress.
    if (this.pending) return work(this);

    const ops: GarageOp[] = [];
    const result = await work(new RemoteGarageRepository(this.backend, ops));
    if (ops.length > 0) await this.backend.applyOps(ops);
    return result;
  }
}
