"use client";

import {
  batterySpec,
  brandSuggestions,
  partKindSuggestions,
  searchSuggestions,
  type Item,
  type VehicleType,
} from "@rc-fleets/core";
import {
  Button,
  ComboboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@rc-fleets/ui";
import { useMemo, useState, type SyntheticEvent } from "react";
import { fromDateInputValue, todayInputValue } from "@/lib/dates";
import {
  fieldErrorsFrom,
  priceValue,
  textValue,
  type FieldErrors,
  type FormStatusState,
} from "@/lib/forms";
import { garageService } from "@/lib/use-garage";
import { FormStatus } from "./form-status";
import { KeepReplacedCheckbox } from "./keep-checkbox";

const dateError = "Enter a valid date.";

const installMessages = {
  slot: "Enter the kind of part, such as ESC or motor.",
  name: "Enter the part name.",
  brand: "Keep the brand under 80 characters.",
  price: "Enter a price as a number, such as 89.99, or leave it empty.",
  note: "Keep the note under 4,000 characters.",
  occurredAt: dateError,
};

const runMessages = {
  packs: "Enter a whole number of packs, from 1 to 99.",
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
export function InstallPartForm({
  vehicleId,
  vehicleType,
}: {
  vehicleId: string;
  /** Decides which kinds of part and which brands are suggested first. */
  vehicleType: VehicleType;
}) {
  // The kind of part typed so far, so the brand list can lead with the
  // brands that make that kind of part.
  const [kind, setKind] = useState("");
  const kinds = useMemo(() => partKindSuggestions(vehicleType), [vehicleType]);
  const brands = useMemo(
    () => brandSuggestions(vehicleType, kind),
    [vehicleType, kind],
  );
  const { errors, status, onSubmit } = useLogForm(
    installMessages,
    async (formData, occurredAt) => {
      const note = textValue(formData, "note").trim();
      const event = await garageService().installPart({
        vehicleId,
        slot: textValue(formData, "slot"),
        name: textValue(formData, "name"),
        brand: textValue(formData, "brand"),
        price: priceValue(formData, "price"),
        keepReplaced: formData.get("keepReplaced") === "on",
        ...(note ? { note } : {}),
        occurredAt,
      });
      return `Logged: ${event.summary}.`;
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <ComboboxField
        label="Kind of part"
        name="slot"
        hint="Pick one or type your own. A new part replaces the current one of the same kind."
        required
        maxLength={40}
        suggestions={kinds}
        search={searchSuggestions}
        onValueChange={setKind}
        error={errors.slot}
      />
      <ComboboxField
        label="Brand (optional)"
        name="brand"
        hint="Pick one or type your own."
        maxLength={80}
        suggestions={brands}
        search={searchSuggestions}
        error={errors.brand}
      />
      <TextField
        label="Part name"
        name="name"
        hint="The model, such as Max6 or Badlands MX."
        autoComplete="off"
        required
        maxLength={120}
        error={errors.name}
      />
      <TextField
        label="Price (optional)"
        name="price"
        type="number"
        inputMode="decimal"
        min={0}
        max={1000000}
        step="0.01"
        hint="In dollars. Adds to what this rig has cost."
        error={errors.price}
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
      <KeepReplacedCheckbox name="keepReplaced" />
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

/** Logs that the rig was run. The quickest entry there is: one number. */
export function LogRunForm({
  vehicleId,
  vehicleType,
  batteries,
  onLogged,
}: {
  vehicleId: string;
  vehicleType: VehicleType;
  /** Batteries in use, offered as "which packs did you use". */
  batteries: Item[];
  /** Called with what to tell the person, where the form closes on saving. */
  onLogged?: (message: string) => void;
}) {
  const flies =
    vehicleType === "drone" ||
    vehicleType === "plane" ||
    vehicleType === "helicopter";
  const { errors, status, onSubmit } = useLogForm(
    runMessages,
    async (formData, occurredAt) => {
      const event = await garageService().logRun({
        vehicleId,
        packs: Number(textValue(formData, "packs")),
        batteryIds: formData.getAll("batteryIds").map(String),
        note: textValue(formData, "note"),
        occurredAt,
      });
      const message = `Logged: ${event.summary}.`;
      onLogged?.(message);
      return message;
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <TextField
        label={flies ? "Packs flown" : "Packs or tanks run"}
        name="packs"
        type="number"
        inputMode="numeric"
        min={1}
        max={99}
        step={1}
        defaultValue={1}
        required
        hint="Maintenance reminders count these."
        error={errors.packs}
      />
      {batteries.length > 0 ? (
        <fieldset className="flex min-w-0 flex-col gap-1">
          <legend className="mb-1 text-[0.9375rem] font-semibold">
            Batteries used (optional)
          </legend>
          <p className="text-sm text-fg-muted">
            Each one you tick gains a cycle.
          </p>
          {batteries.map((battery) => (
            <label
              key={battery.id}
              className="flex min-h-11 items-center gap-3 text-[0.9375rem]"
            >
              <input
                type="checkbox"
                name="batteryIds"
                value={battery.id}
                className="size-5 shrink-0 accent-(--color-secondary)"
              />
              <span className="min-w-0 break-words">
                {battery.name}
                {batterySpec(battery) ? (
                  <span className="text-fg-muted">
                    {" "}
                    ({batterySpec(battery)})
                  </span>
                ) : null}
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}
      <TextField
        label="Date"
        name="occurredAt"
        type="date"
        required
        max={todayInputValue()}
        defaultValue={todayInputValue()}
        error={errors.occurredAt}
      />
      <TextAreaField
        label="Note (optional)"
        name="note"
        hint="Such as: club race, wet track."
        maxLength={4000}
        error={errors.note}
      />
      <div className="flex flex-col items-start gap-3">
        <Button type="submit" variant="confirm">
          Log run
        </Button>
        <FormStatus status={status} />
      </div>
    </form>
  );
}
