import { describe, expect, it } from "vitest";
import { MemoryGarageRepository } from "./memory-repository";
import { createGarageService, VehicleNotFoundError } from "./services";

describe("duplicating a rig", () => {
  it("copies what describes the rig, and leaves its past behind", async () => {
    let tick = 0;
    let counter = 0;
    const service = createGarageService(new MemoryGarageRepository(), {
      now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)),
      newId: () => `id-${++counter}`,
    });
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Slash",
      type: "truck",
      make: "Traxxas",
      specs: { Pinion: "19T" },
      purchasedOn: "2025-05-01",
      purchasePrice: 329.99,
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "esc",
      name: "Old ESC",
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "esc",
      name: "Max10",
      brand: "Hobbywing",
      price: 89.99,
    });
    await service.addReminder({
      vehicleId: rig.id,
      title: "Diff oil",
      everyRuns: 15,
    });
    await service.saveSetup({ vehicleId: rig.id, name: "Stock" });
    await service.addTodo({ vehicleId: rig.id, text: "Order arms" });
    await service.logRun({ vehicleId: rig.id, packs: 9 });

    const copy = await service.duplicateVehicle({ vehicleId: rig.id });
    expect(copy).toMatchObject({
      name: "Slash (copy)",
      type: "truck",
      make: "Traxxas",
      specs: { Pinion: "19T" },
      purchasedOn: null,
      purchasePrice: null,
      todos: [],
    });
    expect(copy.id).not.toBe(rig.id);
    expect(copy.setups).toMatchObject([{ name: "Stock" }]);
    expect(copy.reminders).toMatchObject([
      { title: "Diff oil", everyRuns: 15 },
    ]);
    expect(copy.reminders[0]?.id).not.toBe(
      (await service.getVehicleProfile(rig.id))?.vehicle.reminders[0]?.id,
    );

    const profile = await service.getVehicleProfile(copy.id);
    // Only the part fitted now comes across, without its price.
    expect(profile?.components).toMatchObject([
      { slot: "esc", name: "Max10", brand: "Hobbywing", price: null },
    ]);
    expect(profile?.history).toMatchObject([
      {
        type: "created",
        summary: "Added Slash (copy) to the garage",
        detail: "Copied from Slash, with its part.",
      },
    ]);
    // The original is untouched.
    expect((await service.getVehicleProfile(rig.id))?.history).toHaveLength(4);
  });

  it("takes a name, keeps long names within the limit, and needs a real rig", async () => {
    const service = createGarageService(new MemoryGarageRepository());
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "x".repeat(80),
      type: "car",
    });
    expect(
      (await service.duplicateVehicle({ vehicleId: rig.id })).name,
    ).toHaveLength(80);
    expect(
      (await service.duplicateVehicle({ vehicleId: rig.id, name: "Slash 2" }))
        .name,
    ).toBe("Slash 2");
    await expect(
      service.duplicateVehicle({ vehicleId: "missing" }),
    ).rejects.toBeInstanceOf(VehicleNotFoundError);
  });
});
