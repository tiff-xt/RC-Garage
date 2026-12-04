import type { Vehicle } from "./schemas";

/*
 * The three things that make a rig's page worth coming back to: a part on
 * it, a run logged, and a reminder set. A new person is shown these as a
 * short checklist on their rig until all three are done once.
 */

export const firstStepIds = ["part", "run", "reminder"] as const;
export type FirstStepId = (typeof firstStepIds)[number];

export interface FirstStep {
  id: FirstStepId;
  done: boolean;
}

export function firstSteps(input: {
  vehicle: Pick<Vehicle, "reminders">;
  partCount: number;
  /** Packs run on this rig so far. */
  packs: number;
}): FirstStep[] {
  return [
    { id: "part", done: input.partCount > 0 },
    { id: "run", done: input.packs > 0 },
    { id: "reminder", done: input.vehicle.reminders.length > 0 },
  ];
}

export function firstStepsDone(steps: readonly FirstStep[]): boolean {
  return steps.every((step) => step.done);
}
