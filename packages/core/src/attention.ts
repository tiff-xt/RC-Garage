import { isSold } from "./garage-index";
import { isSnoozed, reminderStatus, type ReminderStatus } from "./runs";
import type {
  GarageData,
  Reminder,
  Todo,
  Vehicle,
  VehicleEvent,
} from "./schemas";

/*
 * What needs doing across the whole garage: maintenance that has come due
 * and to-dos not yet ticked off. Sold rigs are left out, and so is anything
 * the person has put off until a later day.
 */

export interface DueJob {
  vehicle: Vehicle;
  reminder: Reminder;
  status: ReminderStatus;
}

export interface OpenTodo {
  vehicle: Vehicle;
  todo: Todo;
}

export interface Attention {
  /** Reminders that are due now, by rig name and then job. */
  due: DueJob[];
  /** To-dos still open, by rig name, in the order they were written. */
  todos: OpenTodo[];
}

export function selectAttention(
  data: GarageData,
  ownerId: string,
  now: Date = new Date(),
): Attention {
  const rigs = data.vehicles
    .filter((vehicle) => vehicle.ownerId === ownerId && !isSold(vehicle))
    .sort((a, b) => a.name.localeCompare(b.name));

  // Only rigs with reminders need their runs gathered up.
  const runs = new Map<string, VehicleEvent[]>();
  for (const rig of rigs) {
    if (rig.reminders.length > 0) runs.set(rig.id, []);
  }
  for (const event of data.events) {
    if (event.type === "run") runs.get(event.vehicleId)?.push(event);
  }

  const due: DueJob[] = [];
  const todos: OpenTodo[] = [];
  for (const vehicle of rigs) {
    const history = runs.get(vehicle.id) ?? [];
    const jobs = vehicle.reminders
      .map((reminder) => ({
        vehicle,
        reminder,
        status: reminderStatus(reminder, history, now),
      }))
      .filter((job) => job.status.due)
      .sort((a, b) => a.reminder.title.localeCompare(b.reminder.title));
    due.push(...jobs);
    for (const todo of vehicle.todos) {
      if (!todo.done && !isSnoozed(todo, now)) todos.push({ vehicle, todo });
    }
  }
  return { due, todos };
}

/**
 * The jobs in `after` that were not due in `before`, for telling someone the
 * moment a reminder comes round. Matched by reminder, so a job that stays
 * due is not announced twice.
 */
export function newlyDue(
  before: readonly DueJob[],
  after: readonly DueJob[],
): DueJob[] {
  const seen = new Set(before.map((job) => job.reminder.id));
  return after.filter((job) => !seen.has(job.reminder.id));
}
