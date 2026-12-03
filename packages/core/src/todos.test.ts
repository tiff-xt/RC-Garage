import { describe, expect, it } from "vitest";
import { selectGarageRows } from "./garage-index";
import { MemoryGarageRepository } from "./memory-repository";
import { createGarageService, TodoNotFoundError } from "./services";

async function setup() {
  let tick = 0;
  let counter = 0;
  const service = createGarageService(new MemoryGarageRepository(), {
    now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)),
    newId: () => `id-${++counter}`,
  });
  const rig = await service.createVehicle({
    ownerId: "o",
    name: "Slash",
    type: "truck",
  });
  return { service, rig };
}

describe("rig to-dos", () => {
  it("adds, ticks off, un-ticks and deletes", async () => {
    const { service, rig } = await setup();
    const todo = await service.addTodo({
      vehicleId: rig.id,
      text: "  Order rear arms ",
    });
    expect(todo).toMatchObject({ text: "Order rear arms", done: false });
    const ref = { vehicleId: rig.id, todoId: todo.id };

    const ticked = await service.toggleTodo(ref);
    expect(ticked.done).toBe(true);
    expect(ticked.doneAt).not.toBeNull();
    expect(await service.toggleTodo(ref)).toMatchObject({
      done: false,
      doneAt: null,
    });

    await service.deleteTodo(ref);
    await expect(service.toggleTodo(ref)).rejects.toBeInstanceOf(
      TodoNotFoundError,
    );
  });

  it("stays out of the history, and survives an edit to the rig", async () => {
    const { service, rig } = await setup();
    await service.addTodo({ vehicleId: rig.id, text: "Re-glue left tire" });
    await service.updateVehicle({
      vehicleId: rig.id,
      name: "Slash 4x4",
      type: "truck",
    });
    const profile = await service.getVehicleProfile(rig.id);
    expect(profile?.vehicle.todos).toHaveLength(1);
    expect(profile?.history.map((e) => e.summary)).toEqual([
      "Renamed the rig",
      "Added Slash to the garage",
    ]);
  });

  it("clears the done ones and counts the open ones", async () => {
    const { service, rig } = await setup();
    const a = await service.addTodo({ vehicleId: rig.id, text: "A" });
    await service.addTodo({ vehicleId: rig.id, text: "B" });
    await service.toggleTodo({ vehicleId: rig.id, todoId: a.id });
    const rows = selectGarageRows(await service.exportGarage("o"), "o");
    expect(rows[0]?.openTodoCount).toBe(1);
    expect(await service.clearDoneTodos(rig.id)).toBe(1);
    expect(await service.clearDoneTodos(rig.id)).toBe(0);
    expect(
      (await service.getVehicleProfile(rig.id))?.vehicle.todos.map(
        (t) => t.text,
      ),
    ).toEqual(["B"]);
  });

  it("rejects an empty to-do", async () => {
    const { service, rig } = await setup();
    await expect(
      service.addTodo({ vehicleId: rig.id, text: "   " }),
    ).rejects.toThrow();
  });
});
