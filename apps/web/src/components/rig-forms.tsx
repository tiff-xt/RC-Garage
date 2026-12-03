"use client";

import { Button, SelectField, TextAreaField, TextField } from "@rc-fleets/ui";
import { useState, type SyntheticEvent } from "react";
import { fromDateInputValue, todayInputValue } from "@/lib/dates";
import {
  fieldErrorsFrom,
  textValue,
  type FieldErrors,
  type FormStatusState,
} from "@/lib/forms";
import { garageService } from "@/lib/use-garage";
import { FormStatus } from "./form-status";

const dateError = "Enter a valid date.";

const installMessages = {
  slot: "Enter the kind of part, such as ESC or motor.",
  name: "Enter the part name.",
  note: "Keep the note under 4,000 characters.",
  occurredAt: dateError,
};

const entryMessages = {
  summary: "Enter what happened, in 1 to 200 characters.",
  detail: "Keep the details under 4,000 characters.",
  type: "Choose a kind of entry.",
  occurredAt: dateError,
};

const entryTypeOptions = [
  { value: "maintenance", label: "Maintenance" },
  { value: "note", label: "Note" },
] as const;

/**
 * Shared submit plumbing for the two log forms: read the date, run the
 * change, then either reset the form with a confirmation or show errors.
 */
function useLogForm(
  messages: Record<string, string>,
  save: (formData: FormData, occurredAt: string) => Promise<string>,
) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<FormStatusState | null>(null);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const occurredAt = fromDateInputValue(textValue(formData, "occurredAt"));
    if (!occurredAt) {
      setErrors({ occurredAt: dateError });
      setStatus({
        tone: "error",
        message: "Nothing was logged. Fix the date.",
      });
      return;
    }
    try {
      const message = await save(formData, occurredAt);
      form.reset();
      setErrors({});
      setStatus({ tone: "success", message });
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error, messages);
      if (!fieldErrors) throw error;
      setErrors(fieldErrors);
      setStatus({
        tone: "error",
        message: "Nothing was logged. Fix the fields above and try again.",
      });
    }
  }

  return {
    errors,
    status,
    onSubmit: (event: SyntheticEvent<HTMLFormElement>) =>
      void handleSubmit(event),
  };
}

/** Logs a part going onto the rig. Replaces whatever was in that slot. */
export function InstallPartForm({ vehicleId }: { vehicleId: string }) {
  const { errors, status, onSubmit } = useLogForm(
    installMessages,
    async (formData, occurredAt) => {
      const note = textValue(formData, "note").trim();
      const event = await garageService().installPart({
        vehicleId,
        slot: textValue(formData, "slot"),
        name: textValue(formData, "name"),
        ...(note ? { note } : {}),
        occurredAt,
      });
      return `Logged: ${event.summary}.`;
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <TextField
        label="Kind of part"
        name="slot"
        hint="Such as ESC, motor or servo. A new part replaces the current one of the same kind."
        autoComplete="off"
        required
        maxLength={40}
        error={errors.slot}
      />
      <TextField
        label="Part name"
        name="name"
        hint="Such as Max4 ESC."
        autoComplete="off"
        required
        maxLength={120}
        error={errors.name}
      />
      <TextField
        label="Note (optional)"
        name="note"
        autoComplete="off"
        error={errors.note}
      />
      <TextField
        label="Date installed"
        name="occurredAt"
        type="date"
        required
        max={todayInputValue()}
        defaultValue={todayInputValue()}
        error={errors.occurredAt}
      />
      <div className="flex flex-col items-start gap-3">
        <Button type="submit" variant="confirm">
          Log install
        </Button>
        <FormStatus status={status} />
      </div>
    </form>
  );
}

/** Logs maintenance or a free-form note against the rig. */
export function AddEntryForm({ vehicleId }: { vehicleId: string }) {
  const { errors, status, onSubmit } = useLogForm(
    entryMessages,
    async (formData, occurredAt) => {
      const event = await garageService().addNote({
        vehicleId,
        type: textValue(formData, "type") as "note" | "maintenance",
        summary: textValue(formData, "summary"),
        detail: textValue(formData, "detail"),
        occurredAt,
      });
      return `Logged: ${event.summary}.`;
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <SelectField
        label="Kind of entry"
        name="type"
        options={entryTypeOptions}
        defaultValue="maintenance"
        error={errors.type}
      />
      <TextField
        label="What happened"
        name="summary"
        hint="Such as: rebuilt the diffs, or bent a hinge pin at the track."
        autoComplete="off"
        required
        maxLength={200}
        error={errors.summary}
      />
      <TextAreaField
        label="Details (optional)"
        name="detail"
        maxLength={4000}
        error={errors.detail}
      />
      <TextField
        label="Date"
        name="occurredAt"
        type="date"
        required
        max={todayInputValue()}
        defaultValue={todayInputValue()}
        error={errors.occurredAt}
      />
      <div className="flex flex-col items-start gap-3">
        <Button type="submit" variant="confirm">
          Add entry
        </Button>
        <FormStatus status={status} />
      </div>
    </form>
  );
}
