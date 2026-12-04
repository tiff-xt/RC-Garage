import { describe, expect, it } from "vitest";
import { batterySpec, selectBatteries, localDay } from "./batteries";
import { MemoryGarageRepository } from "./memory-repository";
import { countPacks } from "./runs";
import { createGarageService, ItemNotFoundError } from "./services";

function setup() {
  let tick = 0;
  let counter = 0;
  return createGarageService(new MemoryGarageRepository(), {
    now: () => new Date(Date.UTC(2026, 0, 1, 12, 0, tick++)),
    newId: () => `id-${++counter}`,
  });
}

describe("batteries", () => {
  it("adds a pack from form values, with empty fields left unset", async () => {
    const service = setup();
    const pack = await service.addBattery({
      ownerId: "o",
      name: "Pack 1",
      brand: "cnhl",
      cells: "6",
      capacityMah: 5000,
      cycles: "",
      price: "",
    });
    expect(pack).toMatchObject({
      kind: "battery",
      brand: "CNHL",
      cells: 6,
      capacityMah: 5000,
      cycles: 0,
      price: null,
      retiredOn: null,
    });
    expect(batterySpec(pack)).toBe("6S 5000mAh");
    expect(batterySpec({ cells: null, capacityMah: null })).toBe("");
  });

  it("rejects a cell count that is not a sensible whole number", async () => {
    const service = setup();
    for (const cells of [0, 2.5, 99, "many"]) {
      await expect(
        service.addBattery({ ownerId: "o", name: "Pack", cells }),
      ).rejects.toThrow();
    }
  });

  it("gives each battery used on a run one more cycle", async () => {
    const service = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    const a = await service.addBattery({ ownerId: "o", name: "Pack A" });
    const b = await service.addBattery({
      ownerId: "o",
      name: "Pack B",
      cycles: 10,
    });
    const run = await service.logRun({
      vehicleId: rig.id,
      packs: 1,
      batteryIds: [a.id, b.id, a.id],
      note: "Club race.",
    });
    // Two batteries named means two packs, whatever number was typed.
    expect(run).toMatchObject({
      summary: "Ran 2 packs",
      detail: "Club race. Batteries: Pack A, Pack B.",
    });
    expect(countPacks(await service.getHistory(rig.id))).toBe(2);
    const packs = selectBatteries((await service.exportGarage("o")).items, "o");
    expect(packs.map((p) => [p.name, p.cycles])).toEqual([
      ["Pack A", 1],
      ["Pack B", 11],
    ]);
  });

  it("logs nothing when a named battery does not exist", async () => {
    const service = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    await expect(
      service.logRun({ vehicleId: rig.id, packs: 1, batteryIds: ["nope"] }),
    ).rejects.toBeInstanceOf(ItemNotFoundError);
    expect(countPacks(await service.getHistory(rig.id))).toBe(0);
  });

  it("edits, counts a cycle by hand, retires and brings back", async () => {
    const service = setup();
    const pack = await service.addBattery({ ownerId: "o", name: "Pack 1" });
    expect((await service.addBatteryCycle(pack.id)).cycles).toBe(1);
    const retired = await service.updateBattery({
      itemId: pack.id,
      name: "Pack 1 (puffy)",
      cycles: 41,
      retired: true,
    });
    expect(retired).toMatchObject({
      name: "Pack 1 (puffy)",
      cycles: 41,
      retiredOn: "2026-01-01",
    });
    const other = await service.addBattery({ ownerId: "o", name: "Pack 2" });
    const listed = selectBatteries(
      (await service.exportGarage("o")).items,
      "o",
    );
    // Packs in use come before retired ones.
    expect(listed.map((p) => p.id)).toEqual([other.id, pack.id]);
    const back = await service.updateBattery({
      itemId: pack.id,
      name: "Pack 1",
      cycles: 41,
    });
    expect(back.retiredOn).toBeNull();
  });

  it("does not treat a spare as a battery", async () => {
    const service = setup();
    const spare = await service.addSpare({
      ownerId: "o",
      slot: "esc",
      name: "X",
    });
    await expect(service.addBatteryCycle(spare.id)).rejects.toBeInstanceOf(
      ItemNotFoundError,
    );
    await expect(
      service.updateBattery({ itemId: spare.id, name: "X" }),
    ).rejects.toBeInstanceOf(ItemNotFoundError);
  });
});

describe("the local day", () => {
  it("is the day where the person is, late in the evening too", () => {
    // 11:30 at night local time is the next day in UTC for half the world.
    const late = new Date(2026, 11, 3, 23, 30).toISOString();
    expect(localDay(late)).toBe("2026-12-03");
    const early = new Date(2026, 11, 3, 0, 30).toISOString();
    expect(localDay(early)).toBe("2026-12-03");
  });
});
