"use client";

import {
  brandSuggestions,
  isRetired,
  searchSuggestions,
  type Item,
} from "@rc-fleets/core";
import { Button, ComboboxField, TextAreaField, TextField } from "@rc-fleets/ui";
import { useMemo, useState, type SyntheticEvent } from "react";
import {
  fieldErrorsFrom,
  priceValue,
  textValue,
  type FieldErrors,
} from "@/lib/forms";
import { garageService } from "@/lib/use-garage";

const messages = {
  name: "Enter a name or label, in 1 to 120 characters.",
  brand: "Keep the brand under 80 characters.",
  cells: "Enter the cell count as a whole number from 1 to 14.",
  capacityMah: "Enter the capacity in mAh as a whole number.",
  cycles: "Enter the cycles so far as a whole number.",
  price: "Enter a price as a number, such as 64.99, or leave it empty.",
  notes: "Keep the notes under 4,000 characters.",
};

/** Adds a battery, or edits the one given. */
export function BatteryForm({
  ownerId,
  battery,
  onDone,
  onDelete,
}: {
  ownerId: string;
  battery?: Item | undefined;
  onDone: (message: string) => void;
  /** Shown when editing. Asks the screen to confirm the delete. */
  onDelete?: () => void;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const brands = useMemo(() => brandSuggestions("other", "battery"), []);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const fields = {
      name: textValue(formData, "name"),
      brand: textValue(formData, "brand"),
      cells: textValue(formData, "cells"),
      capacityMah: textValue(formData, "capacityMah"),
      cycles: textValue(formData, "cycles"),
      price: priceValue(formData, "price"),
      notes: textValue(formData, "notes"),
      retired: formData.get("retired") === "on",
    };
    try {
      const saved = battery
        ? await garageService().updateBattery({ itemId: battery.id, ...fields })
        : await garageService().addBattery({ ownerId, ...fields });
      onDone(battery ? `Saved ${saved.name}.` : `Added ${saved.name}.`);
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
      className="flex flex-col gap-5"
    >
      <TextField
        label="Name or label"
        name="name"
        hint="What is written on the pack, such as 6S #2."
        autoComplete="off"
        required
        maxLength={120}
        defaultValue={battery?.name ?? ""}
        error={errors.name}
      />
      <ComboboxField
        label="Brand (optional)"
        name="brand"
        hint="Pick one or type your own."
        maxLength={80}
        suggestions={brands}
        search={searchSuggestions}
        defaultValue={battery?.brand ?? ""}
        error={errors.brand}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Cells (S)"
          name="cells"
          type="number"
          inputMode="numeric"
          min={1}
          max={14}
          defaultValue={battery?.cells ?? ""}
          error={errors.cells}
        />
        <TextField
          label="Capacity (mAh)"
          name="capacityMah"
          type="number"
          inputMode="numeric"
          min={1}
          max={100000}
          defaultValue={battery?.capacityMah ?? ""}
          error={errors.capacityMah}
        />
        <TextField
          label="Cycles so far"
          name="cycles"
          type="number"
          inputMode="numeric"
          min={0}
          max={100000}
          defaultValue={battery?.cycles ?? 0}
          error={errors.cycles}
        />
        <TextField
          label="Price (optional)"
          name="price"
          type="number"
          inputMode="decimal"
          min={0}
          max={1000000}
          step="0.01"
          defaultValue={battery?.price ?? ""}
          error={errors.price}
        />
      </div>
      <TextAreaField
        label="Notes (optional)"
        name="notes"
        hint="Such as: slightly puffed, storage charge only."
        maxLength={4000}
        defaultValue={battery?.notes ?? ""}
        error={errors.notes}
      />
      {battery ? (
        <label className="flex min-h-11 items-center gap-3 self-start text-[0.9375rem]">
          <input
            type="checkbox"
            name="retired"
            className="size-5 shrink-0 accent-(--color-secondary)"
            defaultChecked={isRetired(battery)}
          />
          Retired: no longer in use
        </label>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="confirm">
          {battery ? "Save battery" : "Add battery"}
        </Button>
        {battery && onDelete ? (
          <Button variant="danger" onClick={onDelete}>
            Delete battery
          </Button>
        ) : null}
      </div>
    </form>
  );
}
