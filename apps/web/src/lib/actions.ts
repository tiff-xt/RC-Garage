"use server";

import {
  createVehicleInputSchema,
  installPartInputSchema,
  VehicleNotFoundError,
} from "@rc-garage/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import type { FormState } from "./form-state";
import { garage, getCurrentOwnerId } from "./garage";

/** Plain-language messages per field, instead of raw validation output. */
function fieldErrorsFrom(
  error: z.ZodError,
  messages: Record<string, string>,
): FormState["fieldErrors"] {
  const fieldErrors: FormState["fieldErrors"] = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && messages[field]) {
      fieldErrors[field] = messages[field];
    }
  }
  return fieldErrors;
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function createRigAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = createVehicleInputSchema.safeParse({
    ownerId: getCurrentOwnerId(),
    name: text(formData, "name"),
    type: text(formData, "type"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "The rig was not added. Fix the fields below and try again.",
      fieldErrors: fieldErrorsFrom(parsed.error, {
        name: "Enter a name of 1 to 80 characters.",
        type: "Choose a vehicle type.",
      }),
    };
  }

  const vehicle = await garage.createVehicle(parsed.data);
  revalidatePath("/");
  redirect(`/rigs/${vehicle.id}`);
}

export async function installPartAction(
  vehicleId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const note = text(formData, "note").trim();
  const parsed = installPartInputSchema.safeParse({
    vehicleId,
    slot: text(formData, "slot"),
    name: text(formData, "name"),
    ...(note ? { note } : {}),
    source: "manual",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Nothing was logged. Fix the fields below and try again.",
      fieldErrors: fieldErrorsFrom(parsed.error, {
        slot: "Enter the kind of part, such as ESC or motor.",
        name: "Enter the part name.",
        note: "Keep the note under 4,000 characters.",
      }),
    };
  }

  try {
    const event = await garage.installPart(parsed.data);
    revalidatePath(`/rigs/${vehicleId}`);
    revalidatePath("/");
    return {
      status: "success",
      message: `Logged: ${event.summary}.`,
      fieldErrors: {},
    };
  } catch (error) {
    if (error instanceof VehicleNotFoundError) {
      return {
        status: "error",
        message: "This rig no longer exists, so nothing was logged.",
        fieldErrors: {},
      };
    }
    throw error;
  }
}
