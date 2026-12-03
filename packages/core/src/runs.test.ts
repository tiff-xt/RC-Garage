import { describe, expect, it } from "vitest";
import { MemoryGarageRepository } from "./memory-repository";
import { selectGarageRows } from "./garage-index";
import { countPacks, reminderStatus, runSummary } from "./runs";
import {
  createGarageService,
  ListFullError,
  ReminderNotFoundError,
} from "./services";

function setup() {
  const repo = new MemoryGarageRepository();
  let clock = Date.UTC(2026, 0, 1);
  let counter = 0;
  const service = createGarageService(repo, {
    now: () => new Date((clock += 1000)),
    newId: () => `id-${++counter}`,
  });
  return {
    repo,
    service,
    now: () => new Date(clock),
    wait(days: number) {
      clock += days * 86_400_000;
    },
  };
}

describe("runs", () => {
  it("words a run for ground rigs and for aircraft", () => {
    expect(runSummary("truck", 2)).toBe("Ran 2 packs");
    expect(runSummary("drone", 1)).toBe("Flew 1 pack");
  });

  it("logs a run and counts packs from the history", async () => {
    const { service } = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    await service.logRun({ vehicleId: rig.id, packs: 2 });
    const second = await service.logRun({ vehicleId: rig.id, packs: 3 });
    expect(second.summary).toBe("Ran 3 packs");
    const history = await service.getHistory(rig.id);
    expect(countPacks(history)).toBe(5);

    // A run is the person's own entry, so it can be deleted.
    await service.deleteEntry(second.id);
    expect(countPacks(await service.getHistory(rig.id))).toBe(2);
  });

  it("rejects a run with no packs", async () => {
    const { service } = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    await expect(
      service.logRun({ vehicleId: rig.id, packs: 0 }),
    ).rejects.toThrow();
  });
});

describe("maintenance reminders", () => {
  it("needs a number of runs or a number of days", async () => {
    const { service } = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    await expect(
      service.addReminder({ vehicleId: rig.id, title: "Diff oil" }),
    ).rejects.toThrow();
  });

  it("comes due by runs, and starts again once done", async () => {
    const clock = setup();
    const { service } = clock;
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    const reminder = await service.addReminder({
      vehicleId: rig.id,
      title: "Change diff oil",
      everyRuns: 5,
    });
    await service.logRun({ vehicleId: rig.id, packs: 4 });
    let history = await service.getHistory(rig.id);
    const status = reminderStatus(reminder, history, clock.now());
    expect(status).toMatchObject({ packsSince: 4, due: false, soon: true });
    expect(status.progress).toBe("4 of 5 packs");

    await service.logRun({ vehicleId: rig.id, packs: 1 });
    history = await service.getHistory(rig.id);
    expect(reminderStatus(reminder, history, clock.now()).due).toBe(true);
    expect(
      selectGarageRows(
        await service.exportGarage("o"),
        "o",
        {},
        clock.now(),
      )[0],
    ).toMatchObject({ dueCount: 1, packs: 5 });

    const done = await service.completeReminder({
      vehicleId: rig.id,
      reminderId: reminder.id,
    });
    expect(done).toMatchObject({
      type: "maintenance",
      summary: "Change diff oil",
    });
    const profile = await service.getVehicleProfile(rig.id);
    const after = profile?.vehicle.reminders[0];
    if (!profile || !after) throw new Error("reminder missing");
    expect(reminderStatus(after, profile.history, clock.now())).toMatchObject({
      packsSince: 0,
      due: false,
    });
  });

  it("comes due by days", async () => {
    const clock = setup();
    const { service } = clock;
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Wing",
      type: "plane",
    });
    const reminder = await service.addReminder({
      vehicleId: rig.id,
      title: "Check servo horns",
      everyDays: 30,
    });
    clock.wait(29);
    expect(reminderStatus(reminder, [], clock.now()).due).toBe(false);
    clock.wait(1);
    expect(reminderStatus(reminder, [], clock.now())).toMatchObject({
      daysSince: 30,
      due: true,
    });
  });

  it("does not show a sold rig as due", async () => {
    const clock = setup();
    const { service } = clock;
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Old",
      type: "car",
    });
    await service.addReminder({
      vehicleId: rig.id,
      title: "Bearings",
      everyDays: 1,
    });
    clock.wait(5);
    await service.updateVehicle({
      vehicleId: rig.id,
      name: "Old",
      type: "car",
      soldOn: "2026-01-06",
    });
    const rows = selectGarageRows(
      await service.exportGarage("o"),
      "o",
      {},
      clock.now(),
    );
    expect(rows[0]).toMatchObject({ dueCount: 0, sold: true });
    // Editing the rig keeps its reminders.
    expect(rows[0]?.vehicle.reminders).toHaveLength(1);
  });

  it("deletes a reminder, and reports one that is not there", async () => {
    const { service } = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    const reminder = await service.addReminder({
      vehicleId: rig.id,
      title: "Shock oil",
      everyRuns: 20,
    });
    const ref = { vehicleId: rig.id, reminderId: reminder.id };
    await service.deleteReminder(ref);
    await expect(service.deleteReminder(ref)).rejects.toBeInstanceOf(
      ReminderNotFoundError,
    );
    await expect(service.completeReminder(ref)).rejects.toBeInstanceOf(
      ReminderNotFoundError,
    );
  });

  it("stops at 30 reminders on one rig", async () => {
    const { service } = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Kraton",
      type: "truck",
    });
    for (let i = 0; i < 30; i += 1) {
      await service.addReminder({
        vehicleId: rig.id,
        title: `Job ${i}`,
        everyRuns: 5,
      });
    }
    await expect(
      service.addReminder({
        vehicleId: rig.id,
        title: "One more",
        everyRuns: 5,
      }),
    ).rejects.toBeInstanceOf(ListFullError);
  });
});
