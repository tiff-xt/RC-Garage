import { z } from "zod";

const id = z.string().min(1);
const timestamp = z.iso.datetime();
/** A calendar day with no time, such as "2026-12-02". */
const day = z.iso.date();
/** A day from a form, where an empty field means "not set". */
const optionalDay = z.union([z.literal(""), day]).optional();

/** An amount of money, to the cent. No currency is stored. */
const price = z.number().min(0).max(1_000_000);
/** A price from a form, where an empty field means "not set". */
const optionalPrice = z
  .union([z.literal(""), z.coerce.number().min(0).max(1_000_000)])
  .optional();

/** A form's price as stored: rounded to the cent, or null when left empty. */
export function toPrice(value: number | "" | undefined): number | null {
  return value === "" || value === undefined
    ? null
    : Math.round(value * 100) / 100;
}

function soldAfterBought(value: {
  purchasedOn?: string | undefined;
  soldOn?: string | undefined;
}): boolean {
  return !value.purchasedOn || !value.soldOn
    ? true
    : value.soldOn >= value.purchasedOn;
}
const soldAfterBoughtIssue = {
  path: ["soldOn"],
  message: "The sell date is before the purchase date.",
};

/** Every kind of RC vehicle the garage supports. */
export const vehicleTypes = [
  "car",
  "truck",
  "crawler",
  "drone",
  "plane",
  "helicopter",
  "boat",
  "other",
] as const;
export const vehicleTypeSchema = z.enum(vehicleTypes);
export type VehicleType = z.infer<typeof vehicleTypeSchema>;

/**
 * A maintenance job that comes round again, such as "Change diff oil" every
 * 15 runs. It is due once enough runs or days have passed since it was last
 * done. At least one of the two intervals is set.
 */
export const reminderSchema = z.object({
  id,
  title: z.string().trim().min(1).max(80),
  everyRuns: z.number().int().min(1).max(999).nullable(),
  everyDays: z.number().int().min(1).max(3650).nullable(),
  /** When the job was last done. Starts as the moment the reminder was made. */
  lastDoneAt: timestamp,
  createdAt: timestamp,
  /**
   * Put off until this day: the job is not counted as due before it. Null
   * when it has not been put off. Doing the job clears it.
   */
  snoozedUntil: day.nullable().default(null),
});
export type Reminder = z.infer<typeof reminderSchema>;
export const maxReminders = 30;

/** One line on a rig's to-do list, such as "Order rear arms". */
export const todoSchema = z.object({
  id,
  text: z.string().trim().min(1).max(200),
  done: z.boolean(),
  createdAt: timestamp,
  doneAt: timestamp.nullable(),
  /** Put off until this day, and left out of what needs attention before it. */
  snoozedUntil: day.nullable().default(null),
});
export type Todo = z.infer<typeof todoSchema>;
export const maxTodos = 100;

/**
 * A named copy of a rig's specs at one moment, such as "Clay track, cold
 * day", so a setup that worked can be compared against or gone back to.
 */
export const setupSchema = z.object({
  id,
  name: z.string().trim().min(1).max(60),
  notes: z.string().max(1000).nullable(),
  specs: z.record(z.string(), z.string()),
  savedAt: timestamp,
});
export type Setup = z.infer<typeof setupSchema>;
export const maxSetups = 20;

export const vehicleSchema = z.object({
  id,
  ownerId: id,
  name: z.string().trim().min(1).max(80),
  type: vehicleTypeSchema,
  make: z.string().trim().max(80).nullable(),
  model: z.string().trim().max(80).nullable(),
  notes: z.string().max(4000).nullable(),
  /** Free-form specs so each vehicle type can carry its own fields. */
  specs: z.record(z.string(), z.string()),
  /**
   * When the rig was bought and, if it has gone, sold. Both are optional.
   * Garages saved before these existed load with them unset.
   */
  purchasedOn: day.nullable().default(null),
  soldOn: day.nullable().default(null),
  /** What the rig cost to buy and what it sold for. Both optional. */
  purchasePrice: price.nullable().default(null),
  soldPrice: price.nullable().default(null),
  /** Starred by the owner, to keep it at the top of the garage. */
  favorite: z.boolean().default(false),
  /** Maintenance reminders. Rigs saved before these existed have none. */
  reminders: z.array(reminderSchema).max(maxReminders).default([]),
  /** Things still to do on this rig. */
  todos: z.array(todoSchema).max(maxTodos).default([]),
  /** Saved setups. */
  setups: z.array(setupSchema).max(maxSetups).default([]),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type Vehicle = z.infer<typeof vehicleSchema>;

/** A part currently or previously fitted to a vehicle, keyed by slot. */
export const componentSchema = z.object({
  id,
  vehicleId: id,
  /** Lower-case slot name such as "esc", "motor" or "servo". */
  slot: z.string().trim().toLowerCase().min(1).max(40),
  name: z.string().trim().min(1).max(120),
  /**
   * Who makes it, such as "Hobbywing". Optional, and unset on parts logged
   * before brands were recorded.
   */
  brand: z.string().trim().max(80).nullable().default(null),
  /** What the part cost. Optional. */
  price: price.nullable().default(null),
  installedAt: timestamp,
  removedAt: timestamp.nullable(),
});
export type Component = z.infer<typeof componentSchema>;

/**
 * Gear that belongs to the owner rather than to one rig: spare parts in the
 * parts bin, and battery packs, which move between rigs.
 */
export const itemKinds = ["spare", "battery"] as const;
export const itemSchema = z.object({
  id,
  ownerId: id,
  kind: z.enum(itemKinds),
  name: z.string().trim().min(1).max(120),
  brand: z.string().trim().max(80).nullable(),
  price: price.nullable(),
  notes: z.string().max(4000).nullable(),
  /** Spares: the kind of part, such as "esc". */
  slot: z.string().trim().toLowerCase().max(40).nullable(),
  /** Spares: the rig it came off, by name, if it came off one. */
  origin: z.string().max(120).nullable(),
  /** Batteries: cell count, capacity and how many times it has been used. */
  cells: z.number().int().min(1).max(14).nullable(),
  capacityMah: z.number().int().min(1).max(100_000).nullable(),
  cycles: z.number().int().min(0).max(100_000).default(0),
  /** Batteries: the day it was taken out of use. */
  retiredOn: day.nullable(),
  /** Batteries: the plug, such as "XT90". */
  connector: z.string().trim().max(30).nullable().default(null),
  /** Batteries: the discharge rating, as in "100C". */
  cRating: z.number().int().min(1).max(999).nullable().default(null),
  /**
   * Batteries: internal resistance in milliohms per cell, the usual measure
   * of a pack's health, and the day it was last measured.
   */
  internalResistance: z.number().min(0).max(999).nullable().default(null),
  irMeasuredOn: day.nullable().default(null),
  /** The day it was bought. */
  purchasedOn: day.nullable().default(null),
  /** Batteries: the last day it was used on a run or given a cycle. */
  lastUsedOn: day.nullable().default(null),
  /** Spares: how many of this part are in the bin. Price is for each one. */
  quantity: z.number().int().min(1).max(9999).default(1),
  /** Spares: the maker's part number, for reordering. */
  partNumber: z.string().trim().max(60).nullable().default(null),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type Item = z.infer<typeof itemSchema>;
export const maxItems = 500;

export const eventTypes = [
  "created",
  "part_installed",
  "part_removed",
  "spec_changed",
  "maintenance",
  "note",
  "run",
  // Used only when gear history is shown alongside rig history. Entries of
  // this kind live in their own list, not on a rig.
  "gear",
] as const;
export const eventTypeSchema = z.enum(eventTypes);
export type EventType = z.infer<typeof eventTypeSchema>;

export const eventSourceSchema = z.enum(["manual", "chat"]);
export type EventSource = z.infer<typeof eventSourceSchema>;

/**
 * One entry in a vehicle's history. Events are append-only: they are never
 * edited or deleted, which is what makes "show me everything I changed"
 * answerable years later.
 */
export const vehicleEventSchema = z.object({
  id,
  vehicleId: id,
  type: eventTypeSchema,
  summary: z.string().trim().min(1).max(200),
  detail: z.string().max(4000).nullable(),
  before: z.string().nullable(),
  after: z.string().nullable(),
  source: eventSourceSchema,
  occurredAt: timestamp,
  recordedAt: timestamp,
  /** Set when a person corrects an entry they wrote. */
  editedAt: timestamp.nullable(),
});
export type VehicleEvent = z.infer<typeof vehicleEventSchema>;

export const threadSchema = z.object({
  id,
  ownerId: id,
  title: z.string().trim().min(1).max(120),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type Thread = z.infer<typeof threadSchema>;

export const messageSchema = z.object({
  id,
  threadId: id,
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1),
  createdAt: timestamp,
});
export type Message = z.infer<typeof messageSchema>;

// Inputs. Forms, API routes and AI tools all validate against these.

export const createVehicleInputSchema = z
  .object({
    ownerId: id,
    name: vehicleSchema.shape.name,
    type: vehicleTypeSchema,
    make: z.string().trim().max(80).optional(),
    model: z.string().trim().max(80).optional(),
    notes: z.string().max(4000).optional(),
    specs: z.record(z.string(), z.string()).optional(),
    purchasedOn: optionalDay,
    soldOn: optionalDay,
    purchasePrice: optionalPrice,
    soldPrice: optionalPrice,
  })
  .refine(soldAfterBought, soldAfterBoughtIssue);
export type CreateVehicleInput = z.infer<typeof createVehicleInputSchema>;

export const installPartInputSchema = z.object({
  vehicleId: id,
  slot: componentSchema.shape.slot,
  name: componentSchema.shape.name,
  /** Who makes the part. Optional. */
  brand: z.string().trim().max(80).optional(),
  /** What the part cost. Optional. */
  price: optionalPrice,
  /** Put whatever it replaces into the parts bin. */
  keepReplaced: z.boolean().default(false),
  note: z.string().max(4000).optional(),
  /** When the work happened. Defaults to now. */
  occurredAt: timestamp.optional(),
  source: eventSourceSchema.default("manual"),
});
export type InstallPartInput = z.input<typeof installPartInputSchema>;

export const addNoteInputSchema = z.object({
  vehicleId: id,
  summary: vehicleEventSchema.shape.summary,
  detail: z.string().max(4000).optional(),
  type: z.enum(["note", "maintenance"]).default("note"),
  occurredAt: timestamp.optional(),
  source: eventSourceSchema.default("manual"),
});
export type AddNoteInput = z.input<typeof addNoteInputSchema>;

/** A whole number from a form, where an empty field means "not set". */
const optionalInt = (min: number, max: number) =>
  z
    .union([z.literal(""), z.coerce.number().int().min(min).max(max)])
    .optional();

export const batteryInputSchema = z.object({
  name: itemSchema.shape.name,
  brand: z.string().trim().max(80).optional(),
  cells: optionalInt(1, 14),
  capacityMah: optionalInt(1, 100_000),
  cycles: optionalInt(0, 100_000),
  connector: z.string().trim().max(30).optional(),
  cRating: optionalInt(1, 999),
  /** Milliohms per cell. Changing it records today as the day measured. */
  internalResistance: z
    .union([z.literal(""), z.coerce.number().min(0).max(999)])
    .optional(),
  purchasedOn: optionalDay,
  price: optionalPrice,
  notes: z.string().max(4000).optional(),
  /** Taken out of use, but kept as a record. */
  retired: z.boolean().default(false),
});
export const addBatteryInputSchema = batteryInputSchema.extend({ ownerId: id });
export type AddBatteryInput = z.input<typeof addBatteryInputSchema>;
export const updateBatteryInputSchema = batteryInputSchema.extend({
  itemId: id,
});
export type UpdateBatteryInput = z.input<typeof updateBatteryInputSchema>;

export const logRunInputSchema = z.object({
  vehicleId: id,
  /** How many packs or tanks went through the rig. */
  packs: z.number().int().min(1).max(99),
  /** Batteries used. Each one gains a cycle. */
  batteryIds: z.array(id).max(20).default([]),
  note: z.string().max(4000).optional(),
  occurredAt: timestamp.optional(),
  source: eventSourceSchema.default("manual"),
});
export type LogRunInput = z.input<typeof logRunInputSchema>;

export const addReminderInputSchema = z
  .object({
    vehicleId: id,
    title: reminderSchema.shape.title,
    everyRuns: z.number().int().min(1).max(999).optional(),
    everyDays: z.number().int().min(1).max(3650).optional(),
  })
  .refine((value) => value.everyRuns ?? value.everyDays, {
    path: ["everyRuns"],
    error: "Set a number of runs, a number of days, or both.",
  });
export type AddReminderInput = z.infer<typeof addReminderInputSchema>;

export const reminderRefSchema = z.object({ vehicleId: id, reminderId: id });
export type ReminderRef = z.infer<typeof reminderRefSchema>;

export const setFavoriteInputSchema = z.object({
  vehicleId: id,
  favorite: z.boolean(),
});
export type SetFavoriteInput = z.infer<typeof setFavoriteInputSchema>;

export const duplicateVehicleInputSchema = z.object({
  vehicleId: id,
  /** Name for the copy. Defaults to the original's name with "(copy)". */
  name: vehicleSchema.shape.name.optional(),
});
export type DuplicateVehicleInput = z.infer<typeof duplicateVehicleInputSchema>;

export const saveSetupInputSchema = z.object({
  vehicleId: id,
  name: setupSchema.shape.name,
  notes: z.string().max(1000).optional(),
});
export type SaveSetupInput = z.infer<typeof saveSetupInputSchema>;

export const setupRefSchema = z.object({ vehicleId: id, setupId: id });
export type SetupRef = z.infer<typeof setupRefSchema>;

export const addTodoInputSchema = z.object({
  vehicleId: id,
  text: todoSchema.shape.text,
});
export type AddTodoInput = z.infer<typeof addTodoInputSchema>;

export const todoRefSchema = z.object({ vehicleId: id, todoId: id });
export type TodoRef = z.infer<typeof todoRefSchema>;

/** Puts a reminder or a to-do off until a day, or brings it back with null. */
export const snoozeInputSchema = z.object({
  vehicleId: id,
  /** Exactly one of these two says which thing is meant. */
  reminderId: id.optional(),
  todoId: id.optional(),
  until: day.nullable(),
});
export type SnoozeInput = z.infer<typeof snoozeInputSchema>;

export const updateVehicleInputSchema = z
  .object({
    vehicleId: id,
    name: vehicleSchema.shape.name,
    type: vehicleTypeSchema,
    make: z.string().trim().max(80).optional(),
    model: z.string().trim().max(80).optional(),
    notes: z.string().trim().max(4000).optional(),
    specs: z
      .record(
        z.string().trim().min(1).max(60),
        z.string().trim().min(1).max(200),
      )
      .optional(),
    purchasedOn: optionalDay,
    soldOn: optionalDay,
    purchasePrice: optionalPrice,
    soldPrice: optionalPrice,
  })
  .refine(soldAfterBought, soldAfterBoughtIssue);
export type UpdateVehicleInput = z.infer<typeof updateVehicleInputSchema>;

const spareInputSchema = z.object({
  slot: componentSchema.shape.slot,
  name: componentSchema.shape.name,
  brand: z.string().trim().max(80).optional(),
  /** What each one cost. */
  price: optionalPrice,
  quantity: z
    .union([z.literal(""), z.coerce.number().int().min(1).max(9999)])
    .optional(),
  partNumber: z.string().trim().max(60).optional(),
  purchasedOn: optionalDay,
  notes: z.string().max(4000).optional(),
});
export const addSpareInputSchema = spareInputSchema.extend({ ownerId: id });
export type AddSpareInput = z.input<typeof addSpareInputSchema>;
export const updateSpareInputSchema = spareInputSchema.extend({ itemId: id });
export type UpdateSpareInput = z.input<typeof updateSpareInputSchema>;

export const fitSpareInputSchema = z.object({
  itemId: id,
  vehicleId: id,
  /** Put whatever it replaces into the parts bin. */
  keepReplaced: z.boolean().default(false),
  occurredAt: timestamp.optional(),
  source: eventSourceSchema.default("manual"),
});
export type FitSpareInput = z.input<typeof fitSpareInputSchema>;

export const removePartInputSchema = z.object({
  vehicleId: id,
  componentId: id,
  /** Put the part in the parts bin instead of letting it go. */
  keep: z.boolean().default(false),
  note: z.string().max(4000).optional(),
  occurredAt: timestamp.optional(),
  source: eventSourceSchema.default("manual"),
});
export type RemovePartInput = z.input<typeof removePartInputSchema>;

export const updateEntryInputSchema = z.object({
  eventId: id,
  summary: vehicleEventSchema.shape.summary,
  detail: z.string().max(4000).optional(),
  occurredAt: timestamp,
});
export type UpdateEntryInput = z.infer<typeof updateEntryInputSchema>;

/** Everything in a garage, as stored, exported and imported. */
/**
 * One line of history for gear that is not on a rig: a spare added to the
 * parts bin, a battery added, retired or deleted. Like rig history, these
 * are written by the app and never edited.
 */
export const gearEventSchema = z.object({
  id,
  ownerId: id,
  summary: z.string().min(1).max(200),
  detail: z.string().max(4000).nullable(),
  source: eventSourceSchema,
  occurredAt: timestamp,
  recordedAt: timestamp,
});
export type GearEvent = z.infer<typeof gearEventSchema>;

/** Stands in for a rig's id when a gear entry is listed with rig history. */
export const GEAR_HISTORY_ID = "gear";

export const garageDataSchema = z.object({
  vehicles: z.array(vehicleSchema),
  components: z.array(componentSchema),
  events: z.array(vehicleEventSchema),
  /** Spares and batteries. Garages saved before these existed have none. */
  items: z.array(itemSchema).default([]),
  /** History of spares and batteries. */
  gearEvents: z.array(gearEventSchema).default([]),
});
export type GarageData = z.infer<typeof garageDataSchema>;

// Account forms.

const email = z.email().max(254);
const newPassword = z.string().min(8).max(200);

export const signInInputSchema = z.object({
  email,
  password: z.string().min(1),
});
export type SignInInput = z.infer<typeof signInInputSchema>;

export const signUpInputSchema = z
  .object({ email, password: newPassword, confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
  });
export type SignUpInput = z.infer<typeof signUpInputSchema>;

export const passwordResetRequestSchema = z.object({ email });
export type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;

export const newPasswordInputSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
  });
export type NewPasswordInput = z.infer<typeof newPasswordInputSchema>;
