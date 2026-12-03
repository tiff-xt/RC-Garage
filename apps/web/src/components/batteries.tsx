"use client";

import {
  batterySpec,
  brandSuggestions,
  isRetired,
  searchSuggestions,
  type Item,
} from "@rc-fleets/core";
import {
  Badge,
  Button,
  ComboboxField,
  TextAreaField,
  TextField,
  cn,
  toast,
} from "@rc-fleets/ui";
import { IconBattery3, IconPencil, IconPlus } from "@tabler/icons-react";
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

/**
 * One battery, as a card. The bar shows its cycles beside the most-used pack
 * still in service, so the hardest-worked packs stand out at a glance.
 */
export function BatteryCard({
  battery,
  mostCycles,
  onEdit,
}: {
  battery: Item;
  /** The highest cycle count among packs in use. */
  mostCycles: number;
  onEdit: () => void;
}) {
  const retired = isRetired(battery);
  const spec = batterySpec(battery);
  const share =
    mostCycles > 0 ? Math.min(100, (battery.cycles / mostCycles) * 100) : 0;

  return (
    <li
      className={cn(
        "flex h-full flex-col gap-4 rounded-card border p-5",
        retired
          ? "border-dashed border-border-strong"
          : "border-border bg-surface shadow-card",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-fg-muted">
            <IconBattery3 aria-hidden className="size-5" />
            {spec || "Battery"}
            {retired ? <Badge>Retired</Badge> : null}
          </p>
          <h3
            className={cn(
              "font-display text-3xl leading-none font-bold tracking-wide break-words uppercase italic",
              retired && "text-fg-muted",
            )}
          >
            {battery.name}
          </h3>
          {battery.brand ? (
            <p className="text-[0.9375rem]">{battery.brand}</p>
          ) : null}
        </div>
        <Button
          variant="ghost"
          className="-mt-2 -mr-2 w-11 shrink-0 rounded-full px-0"
          aria-label={`Edit ${battery.name}`}
          onClick={onEdit}
        >
          <IconPencil aria-hidden className="size-5" />
        </Button>
      </div>

      {battery.notes ? (
        <p className="line-clamp-2 text-sm break-words text-fg-muted">
          {battery.notes}
        </p>
      ) : null}

      <div className="mt-auto flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p>
            <span className="text-2xl leading-none font-semibold">
              {battery.cycles}
            </span>{" "}
            <span className="text-sm text-fg-muted">
              {battery.cycles === 1 ? "cycle" : "cycles"}
            </span>
          </p>
          {/* Decoration: the number above says the same thing. */}
          <div
            aria-hidden
            className="h-1.5 overflow-hidden rounded-full bg-surface-raised"
          >
            <div
              className={cn(
                "h-full rounded-full",
                retired ? "bg-border-strong" : "bg-secondary",
              )}
              style={{ width: `${retired ? 100 : share}%` }}
            />
          </div>
        </div>
        {retired ? null : (
          <Button
            variant="secondary"
            aria-label={`Add a cycle to ${battery.name}`}
            onClick={() => {
              void garageService()
                .addBatteryCycle(battery.id)
                .then((next) => {
                  toast(
                    `${next.name} is now at ${next.cycles === 1 ? "1 cycle" : `${next.cycles} cycles`}.`,
                  );
                });
            }}
          >
            <IconPlus aria-hidden className="size-5" />1
          </Button>
        )}
      </div>
    </li>
  );
}
