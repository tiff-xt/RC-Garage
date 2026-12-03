import { describe, expect, it } from "vitest";
import { MemoryGarageRepository } from "./memory-repository";
import type { GarageRepository } from "./repository";
import { garageDataSchema } from "./schemas";
import { selectHistory, selectProfile } from "./selectors";
import {
  createGarageService,
  EntryLockedError,
  PartNotFoundError,
  VehicleNotFoundError,
} from "./services";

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

  it("logs one entry per changed field when a rig is edited", async () => {
    const { service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
      specs: { Battery: "6S" },
    });

    await service.updateVehicle({
      vehicleId: vehicle.id,
      name: "XR5 Race",
      type: "car",
      specs: { Battery: "8S", Tires: "Belted" },
    });

    const profile = await service.getVehicleProfile(vehicle.id);
    expect(profile?.vehicle).toMatchObject({
      name: "XR5 Race",
      specs: { Battery: "8S", Tires: "Belted" },
    });
    const changes = profile?.history.filter((e) => e.type === "spec_changed");
    expect(changes).toHaveLength(3);
    expect(changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ before: "XR5", after: "XR5 Race" }),
        expect.objectContaining({
          summary: "Changed spec: Battery",
          before: "6S",
          after: "8S",
        }),
        expect.objectContaining({
          summary: "Added spec: Tires",
          before: null,
          after: "Belted",
        }),
      ]),
    );
  });

  it("logs nothing when an edit changes nothing", async () => {
    const { service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });
    await service.updateVehicle({
      vehicleId: vehicle.id,
      name: "XR5",
      type: "car",
    });
    expect(await service.getHistory(vehicle.id)).toHaveLength(1);
  });

  it("logs purchase and sell dates, and refuses a sale before the purchase", async () => {
    const { service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
      purchasedOn: "2024-03-05",
    });
    expect(vehicle).toMatchObject({ purchasedOn: "2024-03-05", soldOn: null });

    await service.updateVehicle({
      vehicleId: vehicle.id,
      name: "XR5",
      type: "car",
      purchasedOn: "2024-03-05",
      soldOn: "2026-11-30",
    });
    expect((await service.getHistory(vehicle.id))[0]).toMatchObject({
      type: "spec_changed",
      summary: "Set sell date",
      before: null,
      after: "2026-11-30",
    });

    await expect(
      service.updateVehicle({
        vehicleId: vehicle.id,
        name: "XR5",
        type: "car",
        purchasedOn: "2024-03-05",
        soldOn: "2024-01-01",
      }),
    ).rejects.toThrow();
    await expect(
      service.createVehicle({
        ownerId: "owner",
        name: "Bad",
        type: "car",
        soldOn: "2026-02-30",
      }),
    ).rejects.toThrow();
  });

  it("loads a garage saved before the dates existed", () => {
    const loaded = garageDataSchema.parse({
      vehicles: [
        {
          id: "v1",
          ownerId: "owner",
          name: "Old",
          type: "car",
          make: null,
          model: null,
          notes: null,
          specs: {},
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      components: [],
      events: [],
    });
    expect(loaded.vehicles[0]).toMatchObject({
      purchasedOn: null,
      soldOn: null,
    });
  });

  it("records a part's brand, tidied, and shows it in the history", async () => {
    const { service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "Kraton",
      type: "truck",
      make: "arrma",
    });
    // A known make is tidied to the way the brand writes it.
    expect(vehicle.make).toBe("Arrma");

    const first = await service.installPart({
      vehicleId: vehicle.id,
      slot: "ESC",
      name: "Max6",
      brand: "hobbywing",
    });
    expect(first.summary).toBe("Installed Hobbywing Max6 (esc)");

    // A brand already in the name is not doubled, and one that is not in
    // the catalog is kept as typed.
    const second = await service.installPart({
      vehicleId: vehicle.id,
      slot: "esc",
      name: "Castle Mamba X",
      brand: "Castle",
    });
    expect(second).toMatchObject({
      summary: "Installed Castle Mamba X (esc)",
      before: "Hobbywing Max6",
      after: "Castle Mamba X",
    });

    const profile = await service.getVehicleProfile(vehicle.id);
    expect(profile?.components).toMatchObject([
      { slot: "esc", name: "Castle Mamba X", brand: "Castle" },
    ]);

    // No brand is fine, and so is an empty one from a form.
    await service.installPart({
      vehicleId: vehicle.id,
      slot: "motor",
      name: "Stock motor",
      brand: "",
    });
    const motor = (
      await service.getVehicleProfile(vehicle.id)
    )?.components.find((component) => component.slot === "motor");
    expect(motor?.brand).toBeNull();
  });

  it("deletes a rig with its parts and history", async () => {
    const { repo, service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });
    await service.installPart({
      vehicleId: vehicle.id,
      slot: "esc",
      name: "Max4 ESC",
    });

    await service.deleteVehicle(vehicle.id);

    expect(await service.listVehicles("owner")).toEqual([]);
    expect(await repo.listComponents(vehicle.id)).toEqual([]);
    expect(await repo.listEvents(vehicle.id)).toEqual([]);
    await expect(service.deleteVehicle(vehicle.id)).rejects.toBeInstanceOf(
      VehicleNotFoundError,
    );
  });

  it("removes a part and logs it", async () => {
    const { repo, service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });
    await service.installPart({
      vehicleId: vehicle.id,
      slot: "esc",
      name: "Max4 ESC",
    });
    const [part] = await repo.listComponents(vehicle.id);
    if (!part) throw new Error("expected a part");

    await service.removePart({ vehicleId: vehicle.id, componentId: part.id });

    const profile = await service.getVehicleProfile(vehicle.id);
    expect(profile?.components).toEqual([]);
    expect(profile?.history[0]).toMatchObject({
      type: "part_removed",
      before: "Max4 ESC",
    });
    await expect(
      service.removePart({ vehicleId: vehicle.id, componentId: part.id }),
    ).rejects.toBeInstanceOf(PartNotFoundError);
  });

  it("lets a person correct and delete their own entries only", async () => {
    const { service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });
    const note = await service.addNote({
      vehicleId: vehicle.id,
      summary: "Chnaged diff oil",
    });

    const edited = await service.updateEntry({
      eventId: note.id,
      summary: "Changed diff oil",
      occurredAt: "2025-06-01T12:00:00.000Z",
    });
    expect(edited.editedAt).not.toBeNull();
    expect(edited.summary).toBe("Changed diff oil");

    const [created] = (await service.getHistory(vehicle.id)).filter(
      (e) => e.type === "created",
    );
    if (!created) throw new Error("expected a created entry");
    await expect(service.deleteEntry(created.id)).rejects.toBeInstanceOf(
      EntryLockedError,
    );

    await service.deleteEntry(note.id);
    expect(await service.getHistory(vehicle.id)).toHaveLength(1);
  });

  it("exports a garage and imports it without duplicating rigs", async () => {
    const { service } = setup();
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });
    await service.installPart({
      vehicleId: vehicle.id,
      slot: "esc",
      name: "Max4 ESC",
    });
    const backup = await service.exportGarage("owner");

    const other = setup();
    expect(await other.service.importGarage("someone", backup)).toBe(1);
    expect(await other.service.importGarage("someone", backup)).toBe(0);
    const profile = await other.service.getVehicleProfile(vehicle.id);
    expect(profile?.vehicle.ownerId).toBe("someone");
    expect(profile?.components).toHaveLength(1);
    expect(profile?.history).toHaveLength(2);

    await expect(
      other.service.importGarage("someone", { vehicles: "nope" }),
    ).rejects.toThrow();
  });

  it("tells listeners once per committed change", async () => {
    let calls = 0;
    const repo = new MemoryGarageRepository(undefined, {
      onChange: () => {
        calls += 1;
      },
    });
    const { service } = setup(repo);
    const vehicle = await service.createVehicle({
      ownerId: "owner",
      name: "XR5",
      type: "car",
    });
    expect(calls).toBe(1);

    await expect(
      service.installPart({ vehicleId: "missing", slot: "esc", name: "X" }),
    ).rejects.toThrow();
    expect(calls).toBe(1);

    const data = repo.getData();
    expect(selectProfile(data, vehicle.id)?.history).toHaveLength(1);
    expect(selectHistory(data, "owner")[0]?.vehicleName).toBe("XR5");
  });
});
