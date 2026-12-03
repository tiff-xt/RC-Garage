import { describe, expect, it } from "vitest";
import { MemoryGarageRepository } from "./memory-repository";
import { createGarageService, SetupNotFoundError } from "./services";
import { diffSpecs, suggestedSpecs } from "./setups";

async function setup() {
  let tick = 0;
  let counter = 0;
  const service = createGarageService(new MemoryGarageRepository(), {
    now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)),
    newId: () => `id-${++counter}`,
  });
  const rig = await service.createVehicle({
    ownerId: "o",
    name: "B74",
    type: "car",
    specs: { Pinion: "21T", "Rear shock oil": "30wt" },
  });
  const edit = (specs: Record<string, string>) =>
    service.updateVehicle({
      vehicleId: rig.id,
      name: "B74",
      type: "car",
      specs,
    });
  return { service, rig, edit };
}

describe("setups", () => {
  it("lists what differs between a saved setup and the rig now", () => {
    expect(
      diffSpecs(
        { Pinion: "21T", Spur: "78T", Camber: "-1" },
        { Pinion: "23T", Spur: "78T", Tires: "Slicks" },
      ),
    ).toEqual([
      { name: "Camber", saved: "-1", current: null },
      { name: "Pinion", saved: "21T", current: "23T" },
      { name: "Tires", saved: null, current: "Slicks" },
    ]);
    expect(diffSpecs({ a: "1" }, { a: "1" })).toEqual([]);
  });

  it("saves the specs as they are, and is not changed by later edits", async () => {
    const { service, rig, edit } = await setup();
    const saved = await service.saveSetup({
      vehicleId: rig.id,
      name: " Clay, cold ",
      notes: "",
    });
    expect(saved).toMatchObject({
      name: "Clay, cold",
      notes: null,
      specs: { Pinion: "21T", "Rear shock oil": "30wt" },
    });
    await edit({ Pinion: "23T" });
    const now = (await service.getVehicleProfile(rig.id))?.vehicle;
    expect(now?.specs).toEqual({ Pinion: "23T" });
    expect(now?.setups[0]?.specs).toEqual({
      Pinion: "21T",
      "Rear shock oil": "30wt",
    });
  });

  it("goes back to a setup, logging each spec that changed", async () => {
    const { service, rig, edit } = await setup();
    const saved = await service.saveSetup({ vehicleId: rig.id, name: "Clay" });
    await edit({ Pinion: "23T", Tires: "Slicks" });
    const ref = { vehicleId: rig.id, setupId: saved.id };

    expect(await service.applySetup(ref)).toBe(3);
    const profile = await service.getVehicleProfile(rig.id);
    expect(profile?.vehicle.specs).toEqual(saved.specs);
    expect(
      profile?.history.slice(0, 3).map((e) => [e.summary, e.detail]),
    ).toEqual(
      expect.arrayContaining([
        ["Changed spec: Pinion", "Went back to the setup “Clay”."],
        ["Removed spec: Tires", "Went back to the setup “Clay”."],
        ["Added spec: Rear shock oil", "Went back to the setup “Clay”."],
      ]),
    );
    // Already matching: nothing to do, nothing logged.
    expect(await service.applySetup(ref)).toBe(0);
  });

  it("deletes a setup and reports one that is not there", async () => {
    const { service, rig } = await setup();
    const saved = await service.saveSetup({ vehicleId: rig.id, name: "Clay" });
    const ref = { vehicleId: rig.id, setupId: saved.id };
    await service.deleteSetup(ref);
    await expect(service.applySetup(ref)).rejects.toBeInstanceOf(
      SetupNotFoundError,
    );
    await expect(service.deleteSetup(ref)).rejects.toBeInstanceOf(
      SetupNotFoundError,
    );
  });

  it("suggests spec names for the rig type, minus ones already used", () => {
    const names = suggestedSpecs("car", ["pinion ", "Battery"]);
    expect(names).toContain("Spur");
    expect(names).not.toContain("Pinion");
    expect(names).not.toContain("Battery");
    expect(suggestedSpecs("drone", [])).toContain("Rates");
  });
});
