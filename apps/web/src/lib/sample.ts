import { GUEST_OWNER_ID, type GarageService } from "@rc-garage/core";

/**
 * Adds a small example rig so a first-time visitor can see what a filled-in
 * profile and history look like before typing anything. Returns its id.
 */
export async function addSampleRig(service: GarageService): Promise<string> {
  const vehicle = await service.createVehicle({
    ownerId: GUEST_OWNER_ID,
    name: "Sample rig",
    type: "truck",
    notes: "An example to show how a rig looks. Edit it or delete it.",
    specs: { Battery: "Example value", Gearing: "Example value" },
  });
  await service.installPart({
    vehicleId: vehicle.id,
    slot: "esc",
    name: "Example ESC",
  });
  await service.installPart({
    vehicleId: vehicle.id,
    slot: "motor",
    name: "Example motor",
  });
  await service.addNote({
    vehicleId: vehicle.id,
    type: "maintenance",
    summary: "Example: cleaned and re-greased the bearings",
  });
  return vehicle.id;
}
