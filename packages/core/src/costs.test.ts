import { describe, expect, it } from "vitest";
import { rigCost } from "./costs";
import { MemoryGarageRepository } from "./memory-repository";
import { toPrice } from "./schemas";
import { createGarageService } from "./services";

function setup() {
  let tick = 0;
  let counter = 0;
  return createGarageService(new MemoryGarageRepository(), {
    now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)),
    newId: () => `id-${++counter}`,
  });
}

describe("prices", () => {
  it("rounds to the cent and treats an empty field as not set", () => {
    expect(toPrice(89.999)).toBe(90);
    expect(toPrice(0)).toBe(0);
    expect(toPrice("")).toBeNull();
    expect(toPrice(undefined)).toBeNull();
  });

  it("adds up a rig, counting parts that were later replaced", async () => {
    const service = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
      purchasePrice: 549.99,
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "esc",
      name: "Stock ESC",
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "esc",
      name: "Max6",
      price: 159.99,
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "servo",
      name: "Savox",
      price: 0.1 + 0.2,
    });
    const data = await service.exportGarage("o");
    const cost = rigCost(rig, data.components);
    expect(cost).toMatchObject({
      parts: 160.29,
      pricedParts: 2,
      unpricedParts: 1,
      total: 710.28,
      net: null,
      empty: false,
    });
  });

  it("works out the net cost once the rig is sold, and logs price changes", async () => {
    const service = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
      purchasePrice: 500,
    });
    const sold = await service.updateVehicle({
      vehicleId: rig.id,
      name: "Kraton",
      type: "truck",
      purchasePrice: 500,
      soldPrice: 350,
    });
    expect(rigCost(sold, []).net).toBe(150);
    const history = await service.getHistory(rig.id);
    expect(history[0]).toMatchObject({
      summary: "Set sale price",
      before: null,
      after: "350",
    });
  });

  it("has nothing to show when no price was entered", async () => {
    const service = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    expect(rigCost(rig, []).empty).toBe(true);
  });

  it("rejects a negative price and text that is not a number", async () => {
    const service = setup();
    await expect(
      service.createVehicle({
        ownerId: "o",
        name: "Kraton",
        type: "truck",
        purchasePrice: -1,
      }),
    ).rejects.toThrow();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    await expect(
      service.installPart({
        vehicleId: rig.id,
        slot: "esc",
        name: "Max6",
        price: "lots",
      }),
    ).rejects.toThrow();
  });
});
