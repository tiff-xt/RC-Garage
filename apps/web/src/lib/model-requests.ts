import type { VehicleType } from "@rc-fleets/core";
import { getSupabase } from "./supabase";

/**
 * Notes a model someone owns that the "Find your model" list does not
 * have, so the list can grow from what people really own. Only for
 * signed-in people. Never holds up saving the rig: if it cannot be noted,
 * nothing is said.
 */
export function noteUnlistedModel(input: {
  make: string;
  model: string;
  type: VehicleType;
}): void {
  const supabase = getSupabase();
  const model = input.model.trim().slice(0, 80);
  if (!supabase || !model) return;
  const make = input.make.trim().slice(0, 80);
  void supabase
    .from("model_requests")
    .insert({ make: make || null, model, type: input.type })
    .then(
      () => undefined,
      () => undefined,
    );
}
