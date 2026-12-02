"use client";

import { Button, buttonStyles, SelectField, TextField } from "@rc-garage/ui";
import Link from "next/link";
import { useActionState } from "react";
import { createRigAction } from "@/lib/actions";
import { initialFormState } from "@/lib/form-state";
import { vehicleTypeOptions } from "@/lib/vehicle-types";
import { FormMessage } from "./form-message";

export function AddRigForm() {
  const [state, formAction, isPending] = useActionState(
    createRigAction,
    initialFormState,
  );

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      <FormMessage state={state} />
      <TextField
        label="Name"
        name="name"
        hint="What you call it, such as XR5."
        autoComplete="off"
        required
        maxLength={80}
        error={state.fieldErrors.name}
      />
      <SelectField
        label="Type"
        name="type"
        options={vehicleTypeOptions}
        defaultValue="car"
        required
        error={state.fieldErrors.type}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" aria-disabled={isPending}>
          {isPending ? "Adding…" : "Add rig"}
        </Button>
        <Link href="/" className={buttonStyles({ variant: "ghost" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
