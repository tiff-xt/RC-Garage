import { describe, expect, it } from "vitest";
import { newlyDue, selectAttention } from "./attention";
import { selectGarageRows } from "./garage-index";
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

  it("leaves out what has been put off, until its day comes", async () => {
    const { service, now, wait } = setup();
    const rig = await service.createVehicle({
      ownerId: "o",
      name: "Truck",
      type: "truck",
    });
    const reminder = await service.addReminder({
      vehicleId: rig.id,
      title: "Diff oil",
      everyRuns: 1,
    });
    const todo = await service.addTodo({ vehicleId: rig.id, text: "Arms" });
    await service.logRun({ vehicleId: rig.id, packs: 1 });
    const look = async () =>
      selectAttention(await service.exportGarage("o"), "o", now());
    const rowsNow = async () =>
      selectGarageRows(await service.exportGarage("o"), "o", {}, now())[0];
    expect((await look()).due).toHaveLength(1);

    const day = (offset: number) => {
      const date = new Date(now().getTime() + offset * 86_400_000);
      const pad = (value: number) => String(value).padStart(2, "0");
      return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    };
    await service.snooze({
      vehicleId: rig.id,
      reminderId: reminder.id,
      until: day(7),
    });
    await service.snooze({ vehicleId: rig.id, todoId: todo.id, until: day(7) });
    expect(await look()).toEqual({ due: [], todos: [] });
    expect(await rowsNow()).toMatchObject({ dueCount: 0, openTodoCount: 0 });

    // More runs do not bring it back early.
    await service.logRun({ vehicleId: rig.id, packs: 5 });
    expect((await look()).due).toEqual([]);

    wait(8);
    const back = await look();
    expect(back.due.map((job) => job.reminder.title)).toEqual(["Diff oil"]);
    expect(back.todos.map((entry) => entry.todo.text)).toEqual(["Arms"]);

    // Putting it off again, then bringing it straight back.
    await service.snooze({
      vehicleId: rig.id,
      todoId: todo.id,
      until: day(30),
    });
    expect((await look()).todos).toEqual([]);
    await service.snooze({ vehicleId: rig.id, todoId: todo.id, until: null });
    expect((await look()).todos).toHaveLength(1);

    // Doing the job clears the snooze.
    await service.snooze({
      vehicleId: rig.id,
      reminderId: reminder.id,
      until: day(30),
    });
    await service.completeReminder({
      vehicleId: rig.id,
      reminderId: reminder.id,
    });
    const after = (await service.exportGarage("o")).vehicles[0]?.reminders[0];
    expect(after?.snoozedUntil).toBeNull();
  });
});
