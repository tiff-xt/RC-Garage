import { eventTypes, vehicleTypes } from "@rc-fleets/core";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// Enum values come from @rc-fleets/core so the database and the Zod schemas
// cannot drift apart.
export const vehicleTypeEnum = pgEnum("vehicle_type", vehicleTypes);
export const eventTypeEnum = pgEnum("event_type", eventTypes);
export const eventSourceEnum = pgEnum("event_source", ["manual", "chat"]);
export const messageRoleEnum = pgEnum("message_role", ["user", "assistant"]);

const timestamptz = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "string" });

export const vehicles = pgTable(
  "vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Matches the Supabase auth user id once sign-in exists.
    ownerId: uuid("owner_id").notNull(),
    name: text("name").notNull(),
    type: vehicleTypeEnum("type").notNull(),
    make: text("make"),
    model: text("model"),
    notes: text("notes"),
    specs: jsonb("specs").$type<Record<string, string>>().notNull().default({}),
    purchasedOn: date("purchased_on"),
    soldOn: date("sold_on"),
    purchasePrice: numeric("purchase_price", { precision: 10, scale: 2 }),
    soldPrice: numeric("sold_price", { precision: 10, scale: 2 }),
    favorite: boolean("favorite").notNull().default(false),
    reminders: jsonb("reminders").$type<unknown[]>().notNull().default([]),
    todos: jsonb("todos").$type<unknown[]>().notNull().default([]),
    setups: jsonb("setups").$type<unknown[]>().notNull().default([]),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [index("vehicles_owner_idx").on(table.ownerId)],
);

export const components = pgTable(
  "components",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    slot: text("slot").notNull(),
    name: text("name").notNull(),
    brand: text("brand"),
    price: numeric("price", { precision: 10, scale: 2 }),
    installedAt: timestamptz("installed_at").notNull(),
    removedAt: timestamptz("removed_at"),
  },
  (table) => [index("components_vehicle_idx").on(table.vehicleId)],
);

/** Spare parts and battery packs, which belong to a person, not to a rig. */
export const inventoryItems = pgTable(
  "inventory_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id").notNull(),
    kind: text("kind").notNull(),
    name: text("name").notNull(),
    brand: text("brand"),
    price: numeric("price", { precision: 10, scale: 2 }),
    notes: text("notes"),
    slot: text("slot"),
    origin: text("origin"),
    cells: integer("cells"),
    capacityMah: integer("capacity_mah"),
    cycles: integer("cycles").notNull().default(0),
    retiredOn: date("retired_on"),
    connector: text("connector"),
    cRating: integer("c_rating"),
    internalResistance: numeric("internal_resistance", {
      precision: 6,
      scale: 2,
    }),
    irMeasuredOn: date("ir_measured_on"),
    purchasedOn: date("purchased_on"),
    lastUsedOn: date("last_used_on"),
    quantity: integer("quantity").notNull().default(1),
    partNumber: text("part_number"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [index("inventory_items_owner_idx").on(table.ownerId)],
);

/** Append-only history of spares and batteries. */
export const gearEvents = pgTable(
  "gear_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id").notNull(),
    summary: text("summary").notNull(),
    detail: text("detail"),
    source: eventSourceEnum("source").notNull().default("manual"),
    occurredAt: timestamptz("occurred_at").notNull().defaultNow(),
    recordedAt: timestamptz("recorded_at").notNull().defaultNow(),
  },
  (table) => [index("gear_events_owner_idx").on(table.ownerId)],
);

/** Append-only history. Rows are inserted, never updated or deleted. */
export const vehicleEvents = pgTable(
  "vehicle_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    type: eventTypeEnum("type").notNull(),
    summary: text("summary").notNull(),
    detail: text("detail"),
    before: text("before"),
    after: text("after"),
    source: eventSourceEnum("source").notNull().default("manual"),
    occurredAt: timestamptz("occurred_at").notNull(),
    recordedAt: timestamptz("recorded_at").notNull().defaultNow(),
    editedAt: timestamptz("edited_at"),
  },
  (table) => [
    index("vehicle_events_vehicle_time_idx").on(
      table.vehicleId,
      table.occurredAt,
    ),
  ],
);

export const threads = pgTable(
  "threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id").notNull(),
    title: text("title").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [index("threads_owner_idx").on(table.ownerId)],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (table) => [index("messages_thread_idx").on(table.threadId)],
);
