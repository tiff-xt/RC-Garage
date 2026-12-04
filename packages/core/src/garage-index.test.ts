import { describe, expect, it } from "vitest";
import {
  filterGarageRows,
  isFiltering,
  selectGarageRows,
  sortGarageRows,
} from "./garage-index";
import { MemoryGarageRepository } from "./memory-repository";
import type { GarageData, Vehicle, VehicleEvent } from "./schemas";
import { createGarageService } from "./services";

const at = (day: number) => new Date(Date.UTC(2026, 0, day, 12)).toISOString();

function rig(id: string, extra: Partial<Vehicle> = {}): Vehicle {
  return {
    id,
    ownerId: "owner",
    name: id,
    type: "car",
    make: null,
    model: null,
    notes: null,
    specs: {},
    purchasedOn: null,
    soldOn: null,
    purchasePrice: null,
    soldPrice: null,
    favorite: false,
    reminders: [],
    todos: [],
    setups: [],
    createdAt: at(1),
    updatedAt: at(1),
    ...extra,
  };
}

function entry(id: string, vehicleId: string, day: number): VehicleEvent {
  return {
    id,
    vehicleId,
    type: "note",
    summary: id,
    detail: null,
    before: null,
    after: null,
    source: "manual",
    occurredAt: at(day),
    recordedAt: at(day),
    editedAt: null,
  };
}

const data: GarageData = {
  items: [],
  gearEvents: [],
  vehicles: [
    rig("Zephyr", { type: "plane" }),
    rig("Old Basher", { type: "truck", soldOn: "2026-01-20" }),
    rig("Kraton", {
      type: "truck",
      make: "Arrma",
      model: "8S",
      specs: { Battery: "8S LiPo" },
    }),
    rig("Someone else's", { ownerId: "other" }),
  ],
  components: [
    {
      id: "c1",
      vehicleId: "Kraton",
      slot: "esc",
      name: "Max4",
      brand: null,
      price: null,
      installedAt: at(2),
      removedAt: null,
    },
    {
      id: "c2",
      vehicleId: "Kraton",
      slot: "motor",
      name: "Old",
      brand: null,
      price: null,
      installedAt: at(2),
      removedAt: at(3),
    },
    {
      id: "c3",
      vehicleId: "Kraton",
      slot: "motor",
      name: "New",
      brand: null,
      price: null,
      installedAt: at(3),
      removedAt: null,
    },
  ],
  events: [
    entry("first", "Kraton", 2),
    entry("latest", "Kraton", 9),
    entry("middle", "Kraton", 5),
    entry("plane note", "Zephyr", 4),
  ],
};

const labels = { truck: "Truck", plane: "Plane", car: "Car" };
const names = (rows: { vehicle: Vehicle }[]) => rows.map((r) => r.vehicle.name);

describe("garage rows", () => {
  const rows = selectGarageRows(data, "owner", labels);

  it("lists an owner's rigs, active first and sold last, each by name", () => {
    expect(names(rows)).toEqual(["Kraton", "Zephyr", "Old Basher"]);
    expect(rows.map((row) => row.sold)).toEqual([false, false, true]);
  });

  it("counts fitted parts and finds the latest entry for each rig", () => {
    const kraton = rows[0];
    expect(kraton?.partCount).toBe(2);
    expect(kraton?.latestEvent?.summary).toBe("latest");
    expect(rows[2]).toMatchObject({ partCount: 0, latestEvent: undefined });
  });

  it("searches name, make, model, type and specs, needing every word", () => {
    const search = (query: string) => names(filterGarageRows(rows, { query }));
    expect(search("arrma")).toEqual(["Kraton"]);
    expect(search("TRUCK")).toEqual(["Kraton", "Old Basher"]);
    expect(search("lipo")).toEqual(["Kraton"]);
    expect(search("truck 8s")).toEqual(["Kraton"]);
    expect(search("  ")).toEqual(["Kraton", "Zephyr", "Old Basher"]);
    expect(search("nothing like this")).toEqual([]);
  });

  it("filters by type and by active or sold, together with search", () => {
    expect(names(filterGarageRows(rows, { type: "truck" }))).toEqual([
      "Kraton",
      "Old Basher",
    ]);
    expect(names(filterGarageRows(rows, { status: "sold" }))).toEqual([
      "Old Basher",
    ]);
    expect(names(filterGarageRows(rows, { status: "active" }))).toEqual([
      "Kraton",
      "Zephyr",
    ]);
    expect(
      names(
        filterGarageRows(rows, { type: "truck", status: "active", query: "k" }),
      ),
    ).toEqual(["Kraton"]);
  });

  it("knows when a filter is hiding nothing", () => {
    expect(isFiltering({})).toBe(false);
    expect(isFiltering({ query: " ", type: "all", status: "all" })).toBe(false);
    expect(isFiltering({ status: "sold" })).toBe(true);
  });

  it("stays quick with a very large garage", () => {
    const many: GarageData = {
      vehicles: [],
      components: [],
      events: [],
      items: [],
      gearEvents: [],
    };
    for (let i = 0; i < 2000; i += 1) {
      const id = `rig-${String(i)}`;
      many.vehicles.push(rig(id, { name: `Rig ${String(i)}`, make: "Arrma" }));
      for (let e = 0; e < 25; e += 1) {
        many.events.push(entry(`${id}-${String(e)}`, id, (e % 27) + 1));
      }
    }
    const started = performance.now();
    const built = selectGarageRows(many, "owner", labels);
    const buildMs = performance.now() - started;
    const filterStarted = performance.now();
    for (let i = 0; i < 20; i += 1)
      filterGarageRows(built, { query: "rig 19" });
    const filterMs = (performance.now() - filterStarted) / 20;

    expect(built).toHaveLength(2000);
    // 2,000 rigs with 50,000 entries. Generous limits, so a slow test
    // machine does not fail this, while a return to rescanning the whole
    // history for every rig (seconds, not milliseconds) would.
    expect(buildMs).toBeLessThan(1500);
    expect(filterMs).toBeLessThan(50);
    console.info(
      `garage index: built in ${buildMs.toFixed(1)} ms, filtered in ${filterMs.toFixed(2)} ms`,
    );
  });
});

describe("favourites", () => {
  it("lead the active rigs, can be filtered to, and never include sold rigs", async () => {
    const service = createGarageService(new MemoryGarageRepository());
    const ids: Record<string, string> = {};
    for (const name of ["Apex", "Bandit", "Comet", "Drifter"]) {
      const rig = await service.createVehicle({
        ownerId: "o",
        name,
        type: "car",
      });
      ids[name] = rig.id;
    }
    await service.setFavorite({ vehicleId: ids.Comet ?? "", favorite: true });
    await service.setFavorite({ vehicleId: ids.Drifter ?? "", favorite: true });
    await service.updateVehicle({
      vehicleId: ids.Drifter ?? "",
      name: "Drifter",
      type: "car",
      soldOn: "2026-01-01",
    });

    const rows = selectGarageRows(await service.exportGarage("o"), "o");
    expect(rows.map((row) => row.vehicle.name)).toEqual([
      "Comet",
      "Apex",
      "Bandit",
      "Drifter",
    ]);
    expect(
      filterGarageRows(rows, { favoritesOnly: true }).map(
        (r) => r.vehicle.name,
      ),
    ).toEqual(["Comet"]);
    expect(isFiltering({ favoritesOnly: true })).toBe(true);

    // Starring is not a change to the rig: nothing is logged.
    const profile = await service.getVehicleProfile(ids.Comet ?? "");
    expect(profile?.vehicle.favorite).toBe(true);
    expect(profile?.history).toHaveLength(1);
    await service.setFavorite({ vehicleId: ids.Comet ?? "", favorite: false });
    expect(
      selectGarageRows(await service.exportGarage("o"), "o")[0]?.vehicle.name,
    ).toBe("Apex");
  });
});

describe("sorting the garage", () => {
  const data: GarageData = {
    vehicles: [
      rig("Alpha", { createdAt: at(1) }),
      rig("Bravo", { createdAt: at(5), favorite: true }),
      rig("Charlie", { createdAt: at(3) }),
      rig("Delta", { createdAt: at(9), soldOn: "2026-01-20" }),
    ],
    components: [],
    events: [
      { ...entry("e1", "Alpha", 2), type: "run", after: "2" },
      { ...entry("e2", "Charlie", 8), type: "run", after: "5" },
      entry("e3", "Alpha", 10),
    ],
    items: [],
    gearEvents: [],
  };
  const rows = selectGarageRows(data, "owner");
  const names = (by?: Parameters<typeof sortGarageRows>[1]) =>
    sortGarageRows(rows, by).map((row) => row.vehicle.name);

  it("keeps favourites first and sold rigs last in every order", () => {
    expect(names("name")).toEqual(["Bravo", "Alpha", "Charlie", "Delta"]);
    expect(names("lastRun")).toEqual(["Bravo", "Charlie", "Alpha", "Delta"]);
    expect(names("packs")).toEqual(["Bravo", "Charlie", "Alpha", "Delta"]);
    expect(names("changed")).toEqual(["Bravo", "Alpha", "Charlie", "Delta"]);
    expect(names("added")).toEqual(["Bravo", "Charlie", "Alpha", "Delta"]);
  });

  it("still leads with favourites once a filter has narrowed the list", () => {
    const some = filterGarageRows(rows, { query: "a" });
    expect(sortGarageRows(some, "packs").map((r) => r.vehicle.name)[0]).toBe(
      "Bravo",
    );
  });
});
