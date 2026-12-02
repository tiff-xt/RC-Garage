"use client";

import { Button, TextField } from "@rc-garage/ui";
import { useActionState } from "react";
import { installPartAction } from "@/lib/actions";
import { initialFormState } from "@/lib/form-state";
import { FormMessage } from "./form-message";

export function InstallPartForm({ vehicleId }: { vehicleId: string }) {
  const [state, formAction, isPending] = useActionState(
    installPartAction.bind(null, vehicleId),
    initialFormState,
  );

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Kind of part"
          name="slot"
          hint="Such as ESC, motor or servo."
          autoComplete="off"
          required
          maxLength={40}
          error={state.fieldErrors.slot}
        />
        <TextField
          label="Part name"
          name="name"
          hint="Such as Max4 ESC."
          autoComplete="off"
          required
          maxLength={120}
          error={state.fieldErrors.name}
        />
      </div>
      <TextField
        label="Note (optional)"
        name="note"
        autoComplete="off"
        error={state.fieldErrors.note}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" aria-disabled={isPending}>
          {isPending ? "Logging…" : "Log install"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
