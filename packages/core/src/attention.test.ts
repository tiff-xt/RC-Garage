import { describe, expect, it } from "vitest";
import { newlyDue, selectAttention } from "./attention";
import { MemoryGarageRepository } from "./memory-repository";
import { createGarageService } from "./services";

function setup() {
  const repo = new MemoryGarageRepository();
  let clock = Date.UTC(2026, 0, 1);
  let counter = 0;
  const service = createGarageService(repo, {
    now: () => new Date((clock += 1000)),
    newId: () => `id-${++counter}`,
  });
  return {
    service,
    now: () => new Date(clock),
    wait: (days: number) => {
      clock += days * 86_400_000;
    },
  };
}

describe("what needs attention", () => {
  it("lists due jobs and open to-dos across rigs, and announces a job once", async () => {
    const { service, now, wait } = setup();
    const truck = await service.createVehicle({
      ownerId: "o",
      name: "Truck",
      type: "truck",
    });
    const buggy = await service.createVehicle({
      ownerId: "o",
      name: "Buggy",
      type: "car",
    });
    await service.addReminder({
      vehicleId: truck.id,
      title: "Diff oil",
      everyRuns: 2,
    });
    await service.addReminder({
      vehicleId: buggy.id,
      title: "Bearings",
      everyDays: 30,
    });
    const todo = await service.addTodo({
      vehicleId: buggy.id,
      text: "Order arms",
    });

    const start = selectAttention(await service.exportGarage("o"), "o", now());
    expect(start.due).toEqual([]);
    expect(start.todos.map((entry) => entry.todo.text)).toEqual(["Order arms"]);

    await service.logRun({ vehicleId: truck.id, packs: 2 });
    const afterRun = selectAttention(
      await service.exportGarage("o"),
      "o",
      now(),
    );
    expect(afterRun.due.map((job) => job.reminder.title)).toEqual(["Diff oil"]);
    expect(
      newlyDue(start.due, afterRun.due).map((job) => job.reminder.title),
    ).toEqual(["Diff oil"]);

    wait(31);
    const later = selectAttention(await service.exportGarage("o"), "o", now());
    // Rigs in name order: Buggy before Truck.
    expect(later.due.map((job) => job.vehicle.name)).toEqual([
      "Buggy",
      "Truck",
    ]);
    expect(
      newlyDue(afterRun.due, later.due).map((job) => job.reminder.title),
    ).toEqual(["Bearings"]);

    await service.toggleTodo({ vehicleId: buggy.id, todoId: todo.id });
    await service.updateVehicle({
      vehicleId: truck.id,
      name: "Truck",
      type: "truck",
      soldOn: "2026-02-01",
    });
    const end = selectAttention(await service.exportGarage("o"), "o", now());
    expect(end.todos).toEqual([]);
    expect(end.due.map((job) => job.vehicle.name)).toEqual(["Buggy"]);
  });
});
