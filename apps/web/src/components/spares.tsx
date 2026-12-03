"use client";

import {
  brandSuggestions,
  partKindSuggestions,
  partLabel,
  searchSuggestions,
  type Item,
  type Vehicle,
} from "@rc-fleets/core";
import {
  Button,
  ComboboxField,
  Dialog,
  SelectField,
  TextField,
} from "@rc-fleets/ui";
import { IconTool, IconTrash } from "@tabler/icons-react";
import { useMemo, useState, type SyntheticEvent } from "react";
import {
  fieldErrorsFrom,
  priceValue,
  textValue,
  type FieldErrors,
} from "@/lib/forms";
import { todayInputValue } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { garageService } from "@/lib/use-garage";
import { KeepReplacedCheckbox } from "./keep-checkbox";

/** Where a spare came from and what it cost, on one line. */
export function spareDetail(spare: Item): string {
  return [
    spare.origin ? `Came off ${spare.origin}` : "Bought as a spare",
    spare.price === null ? "" : formatMoney(spare.price),
    spare.quantity > 1 ? `${spare.quantity} in the bin` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

const messages = {
  slot: "Enter the kind of part, such as ESC or motor.",
  name: "Enter the part name.",
  brand: "Keep the brand under 80 characters.",
  price: "Enter a price as a number, such as 89.99, or leave it empty.",
  quantity: "Enter how many you have as a whole number, 1 or more.",
  partNumber: "Keep the part number under 60 characters.",
  purchasedOn: "Enter the purchase date as a date, not in the future.",
};

/**
 * Adds a spare straight to the parts bin, for one bought ahead of need, or
 * edits the one given.
 */
export function SpareForm({
  ownerId,
  spare,
  onDone,
  onDelete,
}: {
  ownerId: string;
  spare?: Item | undefined;
  onDone: (message: string) => void;
  /** Shown when editing. Asks the screen to confirm the delete. */
  onDelete?: () => void;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [kind, setKind] = useState(spare?.slot ?? "");
  // Spares are not tied to a rig, so suggestions are not narrowed by type.
  const kinds = useMemo(() => partKindSuggestions("other"), []);
  const brands = useMemo(() => brandSuggestions("other", kind), [kind]);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    try {
      const fields = {
        slot: textValue(formData, "slot"),
        name: textValue(formData, "name"),
        brand: textValue(formData, "brand"),
        price: priceValue(formData, "price"),
        quantity: textValue(formData, "quantity"),
        partNumber: textValue(formData, "partNumber"),
        purchasedOn: textValue(formData, "purchasedOn"),
      };
      if (spare) {
        const saved = await garageService().updateSpare({
          itemId: spare.id,
          ...fields,
        });
        onDone(`Saved ${partLabel(saved)}.`);
      } else {
        const added = await garageService().addSpare({ ownerId, ...fields });
        onDone(`Added to the parts bin: ${partLabel(added)}.`);
      }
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
      <ComboboxField
        label="Kind of part"
        name="slot"
        hint="Pick one or type your own."
        required
        maxLength={40}
        suggestions={kinds}
        search={searchSuggestions}
        onValueChange={setKind}
        defaultValue={spare?.slot ?? ""}
        error={errors.slot}
      />
      <ComboboxField
        label="Brand (optional)"
        name="brand"
        hint="Pick one or type your own."
        maxLength={80}
        suggestions={brands}
        search={searchSuggestions}
        defaultValue={spare?.brand ?? ""}
        error={errors.brand}
      />
      <TextField
        label="Part name"
        name="name"
        autoComplete="off"
        required
        maxLength={120}
        defaultValue={spare?.name ?? ""}
        error={errors.name}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Part number"
          name="partNumber"
          autoComplete="off"
          maxLength={60}
          defaultValue={spare?.partNumber ?? ""}
          error={errors.partNumber}
        />
        <TextField
          label="How many"
          name="quantity"
          type="number"
          inputMode="numeric"
          min={1}
          max={9999}
          defaultValue={spare?.quantity ?? 1}
          error={errors.quantity}
        />
        <TextField
          label="Price each"
          name="price"
          type="number"
          inputMode="decimal"
          min={0}
          max={1000000}
          step="0.01"
          defaultValue={spare?.price ?? ""}
          error={errors.price}
        />
        <TextField
          label="Bought on"
          name="purchasedOn"
          type="date"
          max={todayInputValue()}
          defaultValue={spare?.purchasedOn ?? ""}
          error={errors.purchasedOn}
        />
      </div>
      <p className="-mt-2 text-sm text-fg-muted">
        Only the kind and name are needed. The part number is what you would
        reorder by.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="confirm">
          {spare ? "Save spare" : "Add to parts bin"}
        </Button>
        {spare && onDelete ? (
          <Button variant="danger" onClick={onDelete}>
            Delete spare
          </Button>
        ) : null}
      </div>
    </form>
  );
}

/** Asks which rig a spare goes on, then fits it. */
export function FitSpareDialog({
  spare,
  vehicles,
  onClose,
  onDone,
}: {
  /** The spare being fitted, or null while the dialog is closed. */
  spare: Item | null;
  vehicles: Vehicle[];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [keepReplaced, setKeepReplaced] = useState(false);
  const active = vehicles.filter((vehicle) => vehicle.soldOn === null);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!spare) return;
    const vehicleId = textValue(new FormData(event.currentTarget), "vehicleId");
    const rig = active.find((vehicle) => vehicle.id === vehicleId);
    if (!rig) return;
    await garageService().fitSpare({
      itemId: spare.id,
      vehicleId,
      keepReplaced,
    });
    setKeepReplaced(false);
    onDone(`Fitted ${partLabel(spare)} to ${rig.name}.`);
  }

  return (
    <Dialog
      open={spare !== null}
      onClose={onClose}
      title={spare ? `Fit ${partLabel(spare)}` : "Fit a spare"}
    >
      {active.length === 0 ? (
        <p>Add a rig to the garage first, then fit this to it.</p>
      ) : (
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="flex flex-col gap-5"
        >
          <SelectField
            label="Which rig"
            name="vehicleId"
            options={active.map((vehicle) => ({
              value: vehicle.id,
              label: vehicle.name,
            }))}
          />
          <p className="text-[0.9375rem] text-fg-muted">
            It replaces that rig&rsquo;s current {spare?.slot ?? "part"}, if it
            has one, and the swap goes in the rig&rsquo;s history.
            {spare && spare.quantity > 1
              ? ` One of your ${spare.quantity} is used.`
              : ""}
          </p>
          <KeepReplacedCheckbox
            checked={keepReplaced}
            onChange={setKeepReplaced}
          />
          <Button type="submit" variant="confirm" className="self-start">
            Fit to rig
          </Button>
        </form>
      )}
    </Dialog>
  );
}

/** One spare in a list, with whatever actions the list offers. */
export function SpareRow({
  spare,
  onFit,
  onDelete,
}: {
  spare: Item;
  onFit: () => void;
  onDelete?: () => void;
}) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-control bg-surface-raised/60 py-2 pr-1.5 pl-4">
      <div className="flex min-w-0 flex-col">
        <span className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
          {spare.slot ?? "part"}
        </span>
        <span className="font-semibold break-words">{partLabel(spare)}</span>
        <span className="text-sm text-fg-muted">{spareDetail(spare)}</span>
      </div>
      <div className="flex shrink-0 items-center">
        <Button
          variant="secondary"
          aria-label={`Fit ${partLabel(spare)}`}
          onClick={onFit}
        >
          <IconTool aria-hidden className="size-5" />
          Fit
        </Button>
        {onDelete ? (
          <Button
            variant="ghost"
            className="w-11 rounded-full px-0 text-danger-text hover:bg-danger-text/10"
            aria-label={`Delete ${partLabel(spare)} from the parts bin`}
            onClick={onDelete}
          >
            <IconTrash aria-hidden className="size-5" />
          </Button>
        ) : null}
      </div>
    </li>
  );
}
