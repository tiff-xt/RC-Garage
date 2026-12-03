import { describe, expect, it } from "vitest";
import { MemoryGarageRepository } from "./memory-repository";
import { GEAR_HISTORY_ID } from "./schemas";
import { isEntryEditable, selectHistory } from "./selectors";
import { createGarageService } from "./services";

function setup() {
  let tick = 0;
  let counter = 0;
  return createGarageService(new MemoryGarageRepository(), {
    now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)),
    newId: () => `id-${++counter}`,
  });
}

describe("gear history", () => {
  it("records what happens to spares and batteries", async () => {
    const service = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    const spare = await service.addSpare({
      ownerId: "o",
      slot: "esc",
      name: "Max6",
      brand: "Hobbywing",
      price: 159.99,
    });
    await service.fitSpare({ itemId: spare.id, vehicleId: rig.id });
    const fitted = (await service.getVehicleProfile(rig.id))?.components[0];
    if (!fitted) throw new Error("part missing");
    await service.removePart({
      vehicleId: rig.id,
      componentId: fitted.id,
      keep: true,
    });
    const pack = await service.addBattery({
      ownerId: "o",
      name: "6S #1",
      cells: 6,
      capacityMah: 5000,
    });
    await service.updateBattery({
      itemId: pack.id,
      name: "6S #1",
      cells: 6,
      capacityMah: 5000,
      cycles: 40,
      retired: true,
    });
    await service.deleteItem(pack.id);

    const data = await service.exportGarage("o");
    expect(
      [...data.gearEvents]
        .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
        .map((event) => [event.summary, event.detail]),
    ).toEqual([
      ["Added Hobbywing Max6 (esc) to the parts bin", "Cost 159.99."],
      ["Fitted Hobbywing Max6 (esc) to Kraton", "From the parts bin."],
      ["Kept Hobbywing Max6 (esc) in the parts bin", "It came off Kraton."],
      ["Added the battery 6S #1", "6S 5000mAh"],
      ["Retired the battery 6S #1", "Cycles set from 0 to 40. At 40 cycles."],
      ["Deleted the battery 6S #1", "It had 40 cycles."],
    ]);
  });

  it("is listed with rig history, under Gear, and cannot be edited", async () => {
    const service = setup();
    await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    await service.addBattery({ ownerId: "o", name: "Pack" });
    await service.addBattery({ ownerId: "someone-else", name: "Theirs" });

    const history = selectHistory(await service.exportGarage("o"), "o");
    expect(history.map((entry) => [entry.vehicleName, entry.summary])).toEqual([
      ["Gear", "Added the battery Pack"],
      ["Kraton", "Added Kraton to the garage"],
    ]);
    const gear = history[0];
    expect(gear).toMatchObject({ vehicleId: GEAR_HISTORY_ID, type: "gear" });
    expect(gear && isEntryEditable(gear)).toBe(false);
  });

  it("travels in a backup once, and can be cleared", async () => {
    const service = setup();
    await service.addBattery({ ownerId: "o", name: "Pack" });
    const backup = await service.exportGarage("o");

    const other = createGarageService(new MemoryGarageRepository());
    await other.importGarage("me", backup);
    await other.importGarage("me", backup);
    const moved = await other.exportGarage("me");
    expect(moved.gearEvents).toHaveLength(1);
    expect(moved.gearEvents[0]?.ownerId).toBe("me");

    await other.clearGearHistory("me");
    expect((await other.exportGarage("me")).gearEvents).toEqual([]);
  });
});
