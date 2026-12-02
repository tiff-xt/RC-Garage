import type { GarageData } from "./memory-repository";

/** Owner id used until real sign-in exists. */
export const DEMO_OWNER_ID = "demo-owner";

/**
 * Sample data for local development. It stands in for the database until
 * Supabase is connected, and is deliberately small.
 */
export const demoGarageData: GarageData = {
  vehicles: [
    {
      id: "xr5",
      ownerId: DEMO_OWNER_ID,
      name: "XR5",
      type: "car",
      make: null,
      model: null,
      notes: "Sample rig. Replace with your own.",
      specs: { Battery: "Sample value", Tires: "Sample value" },
      createdAt: "2026-11-20T18:00:00.000Z",
      updatedAt: "2026-12-02T07:00:00.000Z",
    },
    {
      id: "sample-quad",
      ownerId: DEMO_OWNER_ID,
      name: "Sample quad",
      type: "drone",
      make: null,
      model: null,
      notes: null,
      specs: {},
      createdAt: "2026-11-25T18:00:00.000Z",
      updatedAt: "2026-11-25T18:00:00.000Z",
    },
    {
      id: "sample-boat",
      ownerId: DEMO_OWNER_ID,
      name: "Sample boat",
      type: "boat",
      make: null,
      model: null,
      notes: null,
      specs: {},
      createdAt: "2026-11-28T18:00:00.000Z",
      updatedAt: "2026-11-28T18:00:00.000Z",
    },
  ],
  components: [
    {
      id: "xr5-esc-1",
      vehicleId: "xr5",
      slot: "esc",
      name: "Max4 ESC",
      installedAt: "2026-12-02T07:00:00.000Z",
      removedAt: null,
    },
  ],
  events: [
    {
      id: "xr5-event-1",
      vehicleId: "xr5",
      type: "created",
      summary: "Added XR5 to the garage",
      detail: null,
      before: null,
      after: null,
      source: "manual",
      occurredAt: "2026-11-20T18:00:00.000Z",
      recordedAt: "2026-11-20T18:00:00.000Z",
    },
    {
      id: "xr5-event-2",
      vehicleId: "xr5",
      type: "part_installed",
      summary: "Installed Max4 ESC (esc)",
      detail: null,
      before: null,
      after: "Max4 ESC",
      source: "chat",
      occurredAt: "2026-12-02T07:00:00.000Z",
      recordedAt: "2026-12-02T07:00:00.000Z",
    },
    {
      id: "quad-event-1",
      vehicleId: "sample-quad",
      type: "created",
      summary: "Added Sample quad to the garage",
      detail: null,
      before: null,
      after: null,
      source: "manual",
      occurredAt: "2026-11-25T18:00:00.000Z",
      recordedAt: "2026-11-25T18:00:00.000Z",
    },
    {
      id: "boat-event-1",
      vehicleId: "sample-boat",
      type: "created",
      summary: "Added Sample boat to the garage",
      detail: null,
      before: null,
      after: null,
      source: "manual",
      occurredAt: "2026-11-28T18:00:00.000Z",
      recordedAt: "2026-11-28T18:00:00.000Z",
    },
  ],
};
