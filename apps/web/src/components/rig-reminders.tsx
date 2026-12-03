"use client";

import {
  reminderStatus,
  type Reminder,
  type Vehicle,
  type VehicleEvent,
} from "@rc-fleets/core";
import { Badge, Button, Card, SectionHeading, TextField } from "@rc-fleets/ui";
import { IconCheck, IconPlus, IconTrash } from "@tabler/icons-react";
import { useState, type SyntheticEvent } from "react";
import { track } from "@/lib/analytics";
import {
  fieldErrorsFrom,
  textValue,
  type FieldErrors,
  type FormStatusState,
} from "@/lib/forms";
import { garageService } from "@/lib/use-garage";
import { FormStatus } from "./form-status";

const messages = {
  title: "Enter the job, in 1 to 80 characters.",
  everyRuns: "Set a number of packs, a number of days, or both.",
  everyDays: "Enter a whole number of days, from 1 to 3,650.",
};

/** An empty number field means "not set"; anything else must be a number. */
function optionalNumber(value: string): number | undefined {
  return value.trim() === "" ? undefined : Number(value);
}

function AddReminderForm({
  vehicleId,
  onDone,
}: {
  vehicleId: string;
  onDone: (message: string) => void;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    try {
      const reminder = await garageService().addReminder({
        vehicleId,
        title: textValue(formData, "title"),
        everyRuns: optionalNumber(textValue(formData, "everyRuns")),
        everyDays: optionalNumber(textValue(formData, "everyDays")),
      });
      onDone(`Reminder added: ${reminder.title}.`);
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error, messages);
      if (!fieldErrors) throw error;
      setErrors(fieldErrors);
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      className="flex flex-col gap-4 rounded-control bg-surface-raised/60 p-4"
    >
      <TextField
        label="Job"
        name="title"
        hint="Such as: change diff oil, or check bearings."
        autoComplete="off"
        maxLength={80}
        required
        error={errors.title}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Every (packs)"
          name="everyRuns"
          type="number"
          inputMode="numeric"
          min={1}
          max={999}
          error={errors.everyRuns}
        />
        <TextField
          label="Every (days)"
          name="everyDays"
          type="number"
          inputMode="numeric"
          min={1}
          max={3650}
          error={errors.everyDays}
        />
      </div>
      <p className="text-sm text-fg-muted">
        Fill in one or both. It comes due at whichever arrives first.
      </p>
      <Button type="submit" variant="confirm" className="self-start">
        Add reminder
      </Button>
    </form>
  );
}

function ReminderRow({
  vehicleId,
  reminder,
  history,
  onDone,
}: {
  vehicleId: string;
  reminder: Reminder;
  history: VehicleEvent[];
  onDone: (message: string) => void;
}) {
  const status = reminderStatus(reminder, history, new Date());
  const ref = { vehicleId, reminderId: reminder.id };

  return (
    <li className="flex items-center justify-between gap-3 rounded-control bg-surface-raised/60 py-2 pr-1.5 pl-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2 font-semibold break-words">
          {reminder.title}
          {status.due ? (
            <Badge className="bg-brand text-on-brand">Due</Badge>
          ) : status.soon ? (
            <Badge>Soon</Badge>
          ) : null}
        </span>
        <span className="text-sm text-fg-muted">{status.progress}</span>
      </div>
      <div className="flex shrink-0">
        <Button
          variant="ghost"
          className="w-11 rounded-full px-0"
          aria-label={`Mark done: ${reminder.title}`}
          onClick={() => {
            track("Reminder Done", { wasDue: status.due });
            void garageService()
              .completeReminder(ref)
              .then(() => {
                onDone(`Logged: ${reminder.title}. The count starts again.`);
              });
          }}
        >
          <IconCheck aria-hidden className="size-5" />
        </Button>
        <Button
          variant="ghost"
          className="w-11 rounded-full px-0 text-danger-text hover:bg-danger-text/10"
          aria-label={`Delete reminder: ${reminder.title}`}
          onClick={() => {
            void garageService()
              .deleteReminder(ref)
              .then(() => {
                onDone(`Reminder deleted: ${reminder.title}.`);
              });
          }}
        >
          <IconTrash aria-hidden className="size-5" />
        </Button>
      </div>
    </li>
  );
}

/**
 * Maintenance that comes round again. Each reminder counts the packs run
 * and the days passed since the job was last done, and says when it is due.
 */
export function RigReminders({
  vehicle,
  history,
}: {
  vehicle: Vehicle;
  history: VehicleEvent[];
}) {
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState<FormStatusState | null>(null);
  const done = (message: string) => {
    setAdding(false);
    setStatus({ tone: "success", message });
  };

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeading>Reminders</SectionHeading>
        {adding ? null : (
          <Button
            variant="secondary"
            onClick={() => {
              setAdding(true);
            }}
          >
            <IconPlus aria-hidden className="size-5" />
            Add reminder
          </Button>
        )}
      </div>
      {vehicle.reminders.length === 0 && !adding ? (
        <p className="text-fg-muted">
          No reminders yet. Add one for jobs that come round again, like diff
          oil every 15 packs, and it will tell you when it is due.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {vehicle.reminders.map((reminder) => (
            <ReminderRow
              key={reminder.id}
              vehicleId={vehicle.id}
              reminder={reminder}
              history={history}
              onDone={done}
            />
          ))}
        </ul>
      )}
      {adding ? (
        <>
          <AddReminderForm vehicleId={vehicle.id} onDone={done} />
          <Button
            variant="ghost"
            className="self-start"
            onClick={() => {
              setAdding(false);
            }}
          >
            Cancel
          </Button>
        </>
      ) : null}
      <FormStatus status={status} />
    </Card>
  );
}
