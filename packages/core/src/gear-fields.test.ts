import { describe, expect, it } from "vitest";
import { batterySpec, formatResistance } from "./batteries";
import { MemoryGarageRepository } from "./memory-repository";
import { createGarageService } from "./services";

function setup() {
  let day = 0;
  let counter = 0;
  const clock = {
    now: () => new Date(Date.UTC(2026, 0, 1 + day, 12)),
    wait(days: number) {
      day += days;
    },
  };
  const service = createGarageService(new MemoryGarageRepository(), {
    now: clock.now,
    newId: () => `id-${++counter}`,
  });
  return { service, clock };
}

describe("battery details", () => {
  it("stores the plug, rating, purchase date and a dated resistance reading", async () => {
    const { service } = setup();
    const pack = await service.addBattery({
      ownerId: "o",
      name: "6S #1",
      cells: 6,
      capacityMah: 5000,
      cRating: "100",
      connector: " XT90 ",
      internalResistance: "3.456",
      purchasedOn: "2025-06-01",
    });
    expect(pack).toMatchObject({
      connector: "XT90",
      cRating: 100,
      internalResistance: 3.46,
      irMeasuredOn: "2026-01-01",
      purchasedOn: "2025-06-01",
      lastUsedOn: null,
    });
    expect(batterySpec(pack)).toBe("6S 5000mAh 100C");
    expect(formatResistance(3.5)).toBe("3.5 mΩ");
  });

  it("dates a new reading today, keeps the date of an unchanged one, and logs the change", async () => {
    const { service, clock } = setup();
    const pack = await service.addBattery({
      ownerId: "o",
      name: "Pack",
      internalResistance: 3,
    });
    clock.wait(30);
    const same = await service.updateBattery({
      itemId: pack.id,
      name: "Pack",
      internalResistance: 3,
    });
    expect(same.irMeasuredOn).toBe("2026-01-01");
    const worse = await service.updateBattery({
      itemId: pack.id,
      name: "Pack",
      internalResistance: 5.5,
    });
    expect(worse).toMatchObject({
      internalResistance: 5.5,
      irMeasuredOn: "2026-01-31",
    });
    const cleared = await service.updateBattery({
      itemId: pack.id,
      name: "Pack",
      internalResistance: "",
    });
    expect(cleared).toMatchObject({
      internalResistance: null,
      irMeasuredOn: null,
    });
    const details = (await service.exportGarage("o")).gearEvents.map(
      (event) => event.detail,
    );
    expect(details).toContain("Internal resistance went from 3 mΩ to 5.5 mΩ.");
  });

  it("records the day a pack was last used, and never moves it backwards", async () => {
    const { service, clock } = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    const pack = await service.addBattery({ ownerId: "o", name: "Pack" });
    clock.wait(9);
    await service.logRun({
      vehicleId: rig.id,
      packs: 1,
      batteryIds: [pack.id],
    });
    const find = async () =>
      (await service.exportGarage("o")).items.find((i) => i.id === pack.id);
    expect((await find())?.lastUsedOn).toBe("2026-01-10");
    // A run entered late, for an earlier day.
    await service.logRun({
      vehicleId: rig.id,
      packs: 1,
      batteryIds: [pack.id],
      occurredAt: "2026-01-03T09:00:00.000Z",
    });
    expect(await find()).toMatchObject({ lastUsedOn: "2026-01-10", cycles: 2 });
    clock.wait(5);
    expect((await service.addBatteryCycle(pack.id)).lastUsedOn).toBe(
      "2026-01-15",
    );
  });

  it("rejects readings and ratings that make no sense", async () => {
    const { service } = setup();
    for (const bad of [
      { internalResistance: -1 },
      { internalResistance: "high" },
      { cRating: 0 },
      { cRating: 2.5 },
      { purchasedOn: "last spring" },
    ]) {
      await expect(
        service.addBattery({ ownerId: "o", name: "Pack", ...bad }),
      ).rejects.toThrow();
    }
  });
});

describe("spare quantities and part numbers", () => {
  it("fits one at a time and removes the spare when the last one goes", async () => {
    const { service } = setup();
    const a = await service.createVehicle({
      ownerId: "o",
      name: "A",
      type: "car",
    });
    const b = await service.createVehicle({
      ownerId: "o",
      name: "B",
      type: "car",
    });
    const spare = await service.addSpare({
      ownerId: "o",
      slot: "pinion",
      name: "16T Mod1",
      quantity: "2",
      partNumber: " RRP1216 ",
      price: 9.5,
    });
    expect(spare).toMatchObject({ quantity: 2, partNumber: "RRP1216" });

    await service.fitSpare({ itemId: spare.id, vehicleId: a.id });
    let data = await service.exportGarage("o");
    expect(data.items).toMatchObject([{ id: spare.id, quantity: 1 }]);
    expect(data.gearEvents.map((e) => e.detail)).toContain(
      "From the parts bin. 1 left.",
    );

    await service.fitSpare({ itemId: spare.id, vehicleId: b.id });
    data = await service.exportGarage("o");
    expect(data.items).toEqual([]);
    expect(
      data.components.map((c) => [c.vehicleId, c.name, c.price]).sort(),
    ).toEqual(
      [
        [a.id, "16T Mod1", 9.5],
        [b.id, "16T Mod1", 9.5],
      ].sort(),
    );
  });

  it("edits a spare, logging a change in how many there are", async () => {
    const { service } = setup();
    const spare = await service.addSpare({
      ownerId: "o",
      slot: "bearings",
      name: "5x11x4",
    });
    expect(spare.quantity).toBe(1);
    const edited = await service.updateSpare({
      itemId: spare.id,
      slot: "bearings",
      name: "5x11x4",
      quantity: 12,
      partNumber: "AR610035",
    });
    expect(edited).toMatchObject({ quantity: 12, partNumber: "AR610035" });
    expect(
      (await service.exportGarage("o")).gearEvents.map((e) => e.detail),
    ).toContain("Quantity changed from 1 to 12.");
    await expect(
      service.updateSpare({
        itemId: spare.id,
        slot: "bearings",
        name: "5x11x4",
        quantity: 0,
      }),
    ).rejects.toThrow();
  });
});
