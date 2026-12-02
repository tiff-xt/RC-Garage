import { describe, expect, it } from "vitest";
import { MemoryGarageRepository } from "./memory-repository";
import type { GarageRepository } from "./repository";
import { createGarageService, VehicleNotFoundError } from "./services";

function setup(repo: GarageRepository = new MemoryGarageRepository()) {
  let tick = 0;
  let counter = 0;
  const service = createGarageService(repo, {
    now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)),
    newId: () => `id-${++counter}`,
  });
  return { repo, service };
}

describe("garage service", () => {
  it("creates a vehicle with a history entry", async () => {
    const { service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });

    const profile = await service.getVehicleProfile(vehicle.id);
    expect(profile?.vehicle.name).toBe("XR5");
    expect(profile?.history.map((e) => e.type)).toEqual(["created"]);
  });

  it("installs a part and logs it", async () => {
    const { service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });

    await service.installPart({
      vehicleId: vehicle.id,
      slot: "ESC",
      name: "Max4 ESC",
      source: "chat",
    });

    const profile = await service.getVehicleProfile(vehicle.id);
    expect(profile?.components).toMatchObject([
      { slot: "esc", name: "Max4 ESC", removedAt: null },
    ]);
    expect(profile?.history[0]).toMatchObject({
      type: "part_installed",
      before: null,
      after: "Max4 ESC",
      source: "chat",
    });
  });

  it("replaces the part in a slot and records what it replaced", async () => {
    const { service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });
    await service.installPart({
      vehicleId: vehicle.id,
      slot: "esc",
      name: "Old ESC",
    });
    await service.installPart({
      vehicleId: vehicle.id,
      slot: "esc",
      name: "Max4 ESC",
    });

    const profile = await service.getVehicleProfile(vehicle.id);
    expect(profile?.components.map((c) => c.name)).toEqual(["Max4 ESC"]);
    expect(profile?.history[0]).toMatchObject({
      before: "Old ESC",
      after: "Max4 ESC",
    });
  });

  it("returns history newest first", async () => {
    const { service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });
    await service.addNote({
      vehicleId: vehicle.id,
      summary: "Backdated note",
      occurredAt: "2020-01-01T00:00:00.000Z",
    });
    await service.addNote({ vehicleId: vehicle.id, summary: "Latest note" });

    const history = await service.getHistory(vehicle.id);
    expect(history.map((e) => e.summary)).toEqual([
      "Latest note",
      "Added XR5 to the garage",
      "Backdated note",
    ]);
  });

  it("rejects changes to a vehicle that does not exist", async () => {
    const { service } = setup();
    await expect(
      service.installPart({ vehicleId: "missing", slot: "esc", name: "Max4" }),
    ).rejects.toBeInstanceOf(VehicleNotFoundError);
  });

  it("rolls back the profile change when the history write fails", async () => {
    class FailingRepository extends MemoryGarageRepository {
      failEvents = false;
      override appendEvent(
        ...args: Parameters<MemoryGarageRepository["appendEvent"]>
      ) {
        if (this.failEvents) return Promise.reject(new Error("write failed"));
        return super.appendEvent(...args);
      }
    }
    const repo = new FailingRepository();
    const { service } = setup(repo);
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });

    repo.failEvents = true;
    await expect(
      service.installPart({
        vehicleId: vehicle.id,
        slot: "esc",
        name: "Max4 ESC",
      }),
    ).rejects.toThrow("write failed");

    const profile = await service.getVehicleProfile(vehicle.id);
    expect(profile?.components).toEqual([]);
  });

  it("rejects invalid input", async () => {
    const { service } = setup();
    await expect(
      service.createVehicle({ ownerId: "owner", name: "  ", type: "car" }),
    ).rejects.toThrow();
  });
});
