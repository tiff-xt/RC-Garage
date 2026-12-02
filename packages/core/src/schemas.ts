import { z } from "zod";

const id = z.string().min(1);
const timestamp = z.iso.datetime();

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
  installedAt: timestamp,
  removedAt: timestamp.nullable(),
});
export type Component = z.infer<typeof componentSchema>;

export const eventTypes = [
  "created",
  "part_installed",
  "part_removed",
  "spec_changed",
  "maintenance",
  "note",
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

export const createVehicleInputSchema = z.object({
  ownerId: id,
  name: vehicleSchema.shape.name,
  type: vehicleTypeSchema,
  make: z.string().trim().max(80).optional(),
  model: z.string().trim().max(80).optional(),
  notes: z.string().max(4000).optional(),
  specs: z.record(z.string(), z.string()).optional(),
});
export type CreateVehicleInput = z.infer<typeof createVehicleInputSchema>;

export const installPartInputSchema = z.object({
  vehicleId: id,
  slot: componentSchema.shape.slot,
  name: componentSchema.shape.name,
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

export const updateVehicleInputSchema = z.object({
  vehicleId: id,
  name: vehicleSchema.shape.name,
  type: vehicleTypeSchema,
  make: z.string().trim().max(80).optional(),
  model: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(4000).optional(),
  specs: z
    .record(z.string().trim().min(1).max(60), z.string().trim().min(1).max(200))
    .optional(),
});
export type UpdateVehicleInput = z.infer<typeof updateVehicleInputSchema>;

export const removePartInputSchema = z.object({
  vehicleId: id,
  componentId: id,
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
export const garageDataSchema = z.object({
  vehicles: z.array(vehicleSchema),
  components: z.array(componentSchema),
  events: z.array(vehicleEventSchema),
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
