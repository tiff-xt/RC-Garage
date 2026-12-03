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
import { formatMoney } from "@/lib/money";
import { garageService } from "@/lib/use-garage";
import { KeepReplacedCheckbox } from "./keep-checkbox";

/** Where a spare came from and what it cost, on one line. */
export function spareDetail(spare: Item): string {
  return [
    spare.origin ? `Came off ${spare.origin}` : "Bought as a spare",
    spare.price === null ? "" : formatMoney(spare.price),
  ]
    .filter(Boolean)
    .join(", ");
}

const messages = {
  slot: "Enter the kind of part, such as ESC or motor.",
  name: "Enter the part name.",
  brand: "Keep the brand under 80 characters.",
  price: "Enter a price as a number, such as 89.99, or leave it empty.",
};

/** Adds a spare straight to the parts bin, for one bought ahead of need. */
export function AddSpareForm({
  ownerId,
  onDone,
}: {
  ownerId: string;
  onDone: (message: string) => void;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [kind, setKind] = useState("");
  // Spares are not tied to a rig, so suggestions are not narrowed by type.
  const kinds = useMemo(() => partKindSuggestions("other"), []);
  const brands = useMemo(() => brandSuggestions("other", kind), [kind]);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    try {
      const spare = await garageService().addSpare({
        ownerId,
        slot: textValue(formData, "slot"),
        name: textValue(formData, "name"),
        brand: textValue(formData, "brand"),
        price: priceValue(formData, "price"),
      });
      onDone(`Added to the parts bin: ${partLabel(spare)}.`);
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
        hint="In dollars."
        error={errors.price}
      />
      <Button type="submit" variant="confirm" className="self-start">
        Add to parts bin
      </Button>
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

/** One spare on the Gear page, as a card with room for its story and price. */
export function SpareCard({
  spare,
  heading: Heading,
  onFit,
  onDelete,
}: {
  spare: Item;
  /** Heading level for the part's name, to fit the list it sits in. */
  heading: "h3" | "h4";
  onFit: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="flex h-full flex-col gap-3 rounded-card border border-border bg-surface p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
            {spare.slot ?? "part"}
          </p>
          <Heading className="text-lg leading-snug font-semibold break-words">
            {partLabel(spare)}
          </Heading>
        </div>
        {spare.price === null ? null : (
          <p className="shrink-0 text-lg font-semibold">
            {formatMoney(spare.price)}
          </p>
        )}
      </div>
      <p className="text-sm text-fg-muted">
        {spare.origin ? `Came off ${spare.origin}` : "Bought as a spare"}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
        <Button
          variant="secondary"
          aria-label={`Fit ${partLabel(spare)}`}
          onClick={onFit}
        >
          <IconTool aria-hidden className="size-5" />
          Fit to a rig
        </Button>
        <Button
          variant="ghost"
          className="w-11 rounded-full px-0 text-danger-text hover:bg-danger-text/10"
          aria-label={`Delete ${partLabel(spare)} from the parts bin`}
          onClick={onDelete}
        >
          <IconTrash aria-hidden className="size-5" />
        </Button>
      </div>
    </li>
  );
}
