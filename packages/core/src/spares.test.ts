import { describe, expect, it } from "vitest";
import { rigCost } from "./costs";
import { MemoryGarageRepository } from "./memory-repository";
import { createGarageService, ItemNotFoundError } from "./services";

async function setup() {
  let tick = 0;
  let counter = 0;
  const service = createGarageService(new MemoryGarageRepository(), {
    now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)),
    newId: () => `id-${++counter}`,
  });
  const truck = await service.createVehicle({
    ownerId: "o",
    name: "Kraton",
    type: "truck",
  });
  const car = await service.createVehicle({
    ownerId: "o",
    name: "Infraction",
    type: "car",
  });
  return { service, truck, car };
}

describe("parts bin", () => {
  it("keeps a removed part, then fits it to another rig with its story", async () => {
    const { service, truck, car } = await setup();
    await service.installPart({
      vehicleId: truck.id,
      slot: "esc",
      name: "Max6",
      brand: "Hobbywing",
      price: 159.99,
    });
    const fitted = (await service.getVehicleProfile(truck.id))?.components[0];
    if (!fitted) throw new Error("part missing");
    const removed = await service.removePart({
      vehicleId: truck.id,
      componentId: fitted.id,
      keep: true,
    });
    expect(removed.detail).toBe("Kept in the parts bin.");

    let data = await service.exportGarage("o");
    expect(data.items).toMatchObject([
      {
        kind: "spare",
        slot: "esc",
        name: "Max6",
        brand: "Hobbywing",
        price: 159.99,
        origin: "Kraton",
      },
    ]);
    const spare = data.items[0];
    if (!spare) throw new Error("spare missing");

    const event = await service.fitSpare({
      itemId: spare.id,
      vehicleId: car.id,
    });
    expect(event).toMatchObject({
      summary: "Installed Hobbywing Max6 (esc)",
      detail: "From the parts bin. It came off Kraton.",
    });
    data = await service.exportGarage("o");
    expect(data.items).toEqual([]);
    // The money was spent on the first rig, and is not counted twice.
    expect(rigCost(truck, data.components).parts).toBe(159.99);
    expect(rigCost(car, data.components).parts).toBe(0);
  });

  it("does not keep a removed part unless asked", async () => {
    const { service, truck } = await setup();
    await service.installPart({
      vehicleId: truck.id,
      slot: "servo",
      name: "S1",
    });
    const part = (await service.getVehicleProfile(truck.id))?.components[0];
    if (!part) throw new Error("part missing");
    await service.removePart({ vehicleId: truck.id, componentId: part.id });
    expect((await service.exportGarage("o")).items).toEqual([]);
  });

  it("can keep the part that a new one replaces", async () => {
    const { service, truck } = await setup();
    await service.installPart({
      vehicleId: truck.id,
      slot: "motor",
      name: "Stock",
    });
    await service.installPart({
      vehicleId: truck.id,
      slot: "motor",
      name: "Hackmoto",
      keepReplaced: true,
    });
    expect((await service.exportGarage("o")).items).toMatchObject([
      { name: "Stock", slot: "motor", origin: "Kraton" },
    ]);
  });

  it("adds a bought spare, whose price counts on the rig it goes to", async () => {
    const { service, car } = await setup();
    const spare = await service.addSpare({
      ownerId: "o",
      slot: "Tires",
      name: "Hoons",
      brand: "arrma",
      price: 44.5,
    });
    expect(spare).toMatchObject({
      slot: "tires",
      brand: "Arrma",
      origin: null,
    });
    await service.fitSpare({ itemId: spare.id, vehicleId: car.id });
    const data = await service.exportGarage("o");
    expect(rigCost(car, data.components).parts).toBe(44.5);
    await expect(
      service.fitSpare({ itemId: spare.id, vehicleId: car.id }),
    ).rejects.toBeInstanceOf(ItemNotFoundError);
  });

  it("deletes a spare, and carries spares through a backup", async () => {
    const { service } = await setup();
    const a = await service.addSpare({ ownerId: "o", slot: "esc", name: "A" });
    await service.addSpare({ ownerId: "o", slot: "esc", name: "B" });
    await service.deleteItem(a.id);
    await expect(service.deleteItem(a.id)).rejects.toBeInstanceOf(
      ItemNotFoundError,
    );
    const backup = await service.exportGarage("o");
    expect(backup.items.map((i) => i.name)).toEqual(["B"]);

    const other = createGarageService(new MemoryGarageRepository());
    await other.importGarage("someone", backup);
    await other.importGarage("someone", backup);
    const moved = await other.exportGarage("someone");
    expect(moved.items).toHaveLength(1);
    expect(moved.items[0]?.ownerId).toBe("someone");
  });
});
