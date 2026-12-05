"use client";

import {
  findStockModel,
  makeSuggestions,
  searchSuggestions,
  selectProfile,
  stockModelSuggestions,
  suggestedSpecs,
  type StockModel,
  type Vehicle,
  type VehicleType,
} from "@rc-fleets/core";
import {
  ComboboxField,
  Button,
  buttonStyles,
  cn,
  Card,
  DisplayHeading,
  SelectField,
  TextAreaField,
  TextField,
} from "@rc-fleets/ui";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type SyntheticEvent } from "react";
import { track } from "@/lib/analytics";
import {
  fieldErrorsFrom,
  priceValue,
  textValue,
  type FieldErrors,
  type FormStatusState,
} from "@/lib/forms";
import { noteUnlistedModel } from "@/lib/model-requests";
import { garageService, useGarage } from "@/lib/use-garage";
import { vehicleTypeOptions } from "@/lib/vehicle-types";
import { FormStatus } from "./form-status";
import { GarageLoading, RigNotFound } from "./garage-states";

/** Popular models whose stock parts can be filled in. Built once. */
const stockModelList = stockModelSuggestions();

interface SpecRow {
  key: string;
  name: string;
  value: string;
}

const messages = {
  name: "Enter a name of 1 to 80 characters.",
  type: "Choose a vehicle type.",
  make: "Keep the make under 80 characters.",
  model: "Keep the model under 80 characters.",
  notes: "Keep the notes under 4,000 characters.",
  purchasedOn: "Enter a real date, or leave it empty.",
  soldOn: "Enter a real date on or after the purchase date, or leave it empty.",
  purchasePrice:
    "Enter a price as a number, such as 549.99, or leave it empty.",
  soldPrice: "Enter a price as a number, such as 350, or leave it empty.",
  specs: "Keep spec names under 60 characters and values under 200.",
};

/** Turns the editable rows into a record, or explains what is wrong. */
function readSpecs(
  rows: SpecRow[],
): { specs: Record<string, string> } | { error: string } {
  const specs: Record<string, string> = {};
  for (const row of rows) {
    const name = row.name.trim();
    const value = row.value.trim();
    // A name with no value is a suggestion that was added and not filled in.
    if (!value) continue;
    if (!name) {
      return { error: "Give every spec a name, or remove it." };
    }
    if (name in specs) {
      return { error: `Use each spec name once. "${name}" appears twice.` };
    }
    specs[name] = value;
  }
  return { specs };
}

export interface RigFormFieldsProps {
  /** The rig being edited, or null to add a new one. */
  vehicle: Vehicle | null;
  ownerId: string;
  /** Called after a successful save. Defaults to opening the rig's page. */
  onSaved?: (vehicle: Vehicle) => void;
  /** Called by Cancel. Defaults to a link back to where the form came from. */
  onCancel?: () => void;
  /**
   * On its own page: two columns when there is room, and a save bar that
   * stays in view. In a dialog the form keeps one column.
   */
  page?: boolean;
}

/**
 * The add and edit form itself, without a page around it, so it can sit in
 * a dialog over the garage or on its own page.
 */
export function RigFormFields({
  vehicle,
  ownerId,
  onSaved,
  onCancel,
  page = false,
}: RigFormFieldsProps) {
  const router = useRouter();
  const accountMode = useGarage()?.mode === "account";
  const [rows, setRows] = useState<SpecRow[]>(() =>
    Object.entries(vehicle?.specs ?? {}).map(([name, value]) => ({
      key: crypto.randomUUID(),
      name,
      value,
    })),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<FormStatusState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  // The chosen type decides which makers are suggested first.
  const [type, setType] = useState<VehicleType>(vehicle?.type ?? "car");
  const makes = useMemo(() => makeSuggestions(type), [type]);
  // A new rig can start from a known model: its make, model and type are
  // filled in, and its stock parts are offered to add with it.
  const [stock, setStock] = useState<StockModel | null>(null);
  const [stockSlots, setStockSlots] = useState<ReadonlySet<string>>(new Set());
  const [name, setName] = useState(vehicle?.name ?? "");
  // The make and model boxes are filled by picking a model. The key makes
  // them start again from the new values; typing in them is left alone.
  const [filled, setFilled] = useState({
    key: 0,
    make: vehicle?.make ?? "",
    model: vehicle?.model ?? "",
  });

  function handleModelText(text: string) {
    const found = findStockModel(text);
    if (found === stock) return;
    setStock(found);
    if (!found) return;
    setType(found.type);
    setStockSlots(new Set(found.parts.map((part) => part.slot)));
    setFilled((current) => ({
      key: current.key + 1,
      make: found.make,
      model: found.model,
    }));
    setName((current) => (current.trim() ? current : found.model));
    track("Stock Model Picked", { model: `${found.make} ${found.model}` });
  }
  const suggestions = suggestedSpecs(
    type,
    rows.map((row) => row.name),
  );
  const cancelHref = vehicle ? `/garage/${vehicle.id}` : "/garage";

  function updateRow(key: string, patch: Partial<SpecRow>) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const formData = new FormData(event.currentTarget);
    const specResult = readSpecs(rows);
    if ("error" in specResult) {
      setErrors({ specs: specResult.error });
      setStatus({
        tone: "error",
        message: "Not saved. Fix the specs and try again.",
      });
      return;
    }

    const fields = {
      name: textValue(formData, "name"),
      type: textValue(formData, "type") as Vehicle["type"],
      make: textValue(formData, "make"),
      model: textValue(formData, "model"),
      notes: textValue(formData, "notes"),
      purchasedOn: textValue(formData, "purchasedOn"),
      soldOn: textValue(formData, "soldOn"),
      purchasePrice: priceValue(formData, "purchasePrice"),
      soldPrice: priceValue(formData, "soldPrice"),
      specs: specResult.specs,
    };

    setIsSaving(true);
    try {
      const saved = vehicle
        ? await garageService().updateVehicle({
            vehicleId: vehicle.id,
            ...fields,
          })
        : await garageService().createVehicle({
            ownerId,
            ...fields,
          });
      if (!vehicle && stock) {
        // The rig is saved. A part that fails to add is not worth losing
        // the rig over: it can be added from the rig's page.
        const parts = stock.parts.filter((part) => stockSlots.has(part.slot));
        for (const part of parts) {
          await garageService()
            .installPart({ vehicleId: saved.id, ...part })
            .catch(() => undefined);
        }
        track("Stock Parts Added", { parts: parts.length });
      }
      // A new rig typed in by hand, on an account: note the model so the
      // list of known models can grow to cover it.
      if (!vehicle && !stock && accountMode && fields.model.trim()) {
        noteUnlistedModel({
          make: fields.make,
          model: fields.model,
          type: fields.type,
        });
      }
      if (onSaved) onSaved(saved);
      else router.push(`/garage/${saved.id}`);
    } catch (error) {
      setIsSaving(false);
      const fieldErrors = fieldErrorsFrom(error, messages);
      if (!fieldErrors) throw error;
      setErrors(fieldErrors);
      setStatus({
        tone: "error",
        message: "Not saved. Fix the fields above and try again.",
      });
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      className={cn("flex flex-col gap-6", page && "@container")}
    >
      {/* On a full page with room, the rig on the left and what it cost and
          its specs on the right, so the whole form fits without scrolling. */}
      <div
        className={cn(
          "flex flex-col gap-6",
          page && "@3xl:grid @3xl:grid-cols-2 @3xl:items-start @3xl:gap-x-10",
        )}
      >
        <div className="flex min-w-0 flex-col gap-6">
          {vehicle ? null : (
            <ComboboxField
              label="Find your model (optional)"
              hint="Pick a popular model to fill in its make, type and stock parts. Not listed? Skip this and fill in the rest."
              maxLength={80}
              suggestions={stockModelList}
              search={searchSuggestions}
              onValueChange={handleModelText}
            />
          )}
          <TextField
            label="Name"
            name="name"
            autoComplete="off"
            required
            maxLength={80}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
            error={errors.name}
          />
          <SelectField
            label="Type"
            name="type"
            options={vehicleTypeOptions}
            value={type}
            onChange={(event) => {
              setType(event.target.value as VehicleType);
            }}
            required
            error={errors.type}
          />
          <div className="grid gap-6 sm:grid-cols-2">
            <ComboboxField
              key={`make-${String(filled.key)}`}
              label="Make (optional)"
              name="make"
              maxLength={80}
              suggestions={makes}
              search={searchSuggestions}
              defaultValue={filled.make}
              error={errors.make}
            />
            <TextField
              key={`model-${String(filled.key)}`}
              label="Model (optional)"
              name="model"
              autoComplete="off"
              maxLength={80}
              defaultValue={filled.model}
              error={errors.model}
            />
          </div>
          {stock ? (
            <fieldset className="flex min-w-0 flex-col gap-1 rounded-control bg-surface-raised/60 p-4">
              <legend className="float-left mb-1 w-full text-sm font-semibold">
                Stock parts to add with it
              </legend>
              <p className="text-sm text-fg-muted">
                What {stock.make} lists for {stock.version}. Untick anything
                your rig does not have. You can change parts later.
              </p>
              <ul className="flex flex-col">
                {stock.parts.map((part) => (
                  <li key={part.slot}>
                    <label className="flex min-h-11 items-center gap-3 text-[0.9375rem]">
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-(--color-secondary)"
                        checked={stockSlots.has(part.slot)}
                        onChange={(event) => {
                          setStockSlots((current) => {
                            const next = new Set(current);
                            if (event.target.checked) next.add(part.slot);
                            else next.delete(part.slot);
                            return next;
                          });
                        }}
                      />
                      <span>
                        <span className="text-fg-muted">
                          {part.slot === "esc"
                            ? "ESC"
                            : part.slot.charAt(0).toUpperCase() +
                              part.slot.slice(1)}
                          :
                        </span>{" "}
                        <span className="font-semibold">
                          {[part.brand, part.name].filter(Boolean).join(" ")}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          ) : null}
          <TextAreaField
            label="Notes (optional)"
            name="notes"
            hint="Anything worth remembering about this rig."
            maxLength={4000}
            defaultValue={vehicle?.notes ?? ""}
            error={errors.notes}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              label="Purchase date (optional)"
              name="purchasedOn"
              type="date"
              defaultValue={vehicle?.purchasedOn ?? ""}
              error={errors.purchasedOn}
            />
            <TextField
              label="Sell date (optional)"
              name="soldOn"
              type="date"
              defaultValue={vehicle?.soldOn ?? ""}
              error={errors.soldOn}
            />
            <TextField
              label="Purchase price (optional)"
              name="purchasePrice"
              type="number"
              inputMode="decimal"
              min={0}
              max={1000000}
              step="0.01"
              hint="In dollars."
              defaultValue={vehicle?.purchasePrice ?? ""}
              error={errors.purchasePrice}
            />
            <TextField
              label="Sale price (optional)"
              name="soldPrice"
              type="number"
              inputMode="decimal"
              min={0}
              max={1000000}
              step="0.01"
              hint="In dollars, if you sold it."
              defaultValue={vehicle?.soldPrice ?? ""}
              error={errors.soldPrice}
            />
          </div>

          <fieldset className="flex min-w-0 flex-col gap-3">
            <legend className="text-sm font-semibold">Specs (optional)</legend>
            <p className="text-sm text-fg-muted">
              Anything you want at a glance, such as battery, gearing or prop
              size.
            </p>
            {rows.map((row, index) => (
              <div key={row.key} className="flex items-end gap-2">
                <TextField
                  label={`Spec ${index + 1} name`}
                  hideLabel
                  placeholder="Name"
                  autoComplete="off"
                  maxLength={60}
                  value={row.name}
                  onChange={(event) => {
                    updateRow(row.key, { name: event.target.value });
                  }}
                  className="min-w-0 flex-1"
                />
                <TextField
                  label={`Spec ${index + 1} value`}
                  hideLabel
                  placeholder="Value"
                  autoComplete="off"
                  maxLength={200}
                  value={row.value}
                  onChange={(event) => {
                    updateRow(row.key, { value: event.target.value });
                  }}
                  className="min-w-0 flex-1"
                />
                <Button
                  variant="ghost"
                  className="w-11 shrink-0 px-0"
                  aria-label={`Remove spec ${row.name.trim() || index + 1}`}
                  onClick={() => {
                    setRows((current) =>
                      current.filter((r) => r.key !== row.key),
                    );
                  }}
                >
                  <IconTrash aria-hidden className="size-5" />
                </Button>
              </div>
            ))}
            {suggestions.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-fg-muted">
                  Common for this kind of rig. Tap to add, then fill in the
                  value:
                </p>
                <ul className="flex flex-wrap gap-2">
                  {suggestions.map((name) => (
                    <li key={name}>
                      <Button
                        variant="secondary"
                        className="rounded-full"
                        aria-label={`Add spec: ${name}`}
                        onClick={() => {
                          setRows((current) => [
                            ...current,
                            { key: crypto.randomUUID(), name, value: "" },
                          ]);
                        }}
                      >
                        <IconPlus aria-hidden className="size-4" />
                        {name}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {errors.specs ? (
              <p className="text-sm font-medium text-danger-text">
                <span className="font-semibold">Error: </span>
                {errors.specs}
              </p>
            ) : null}
            <Button
              variant="secondary"
              className="self-start"
              onClick={() => {
                setRows((current) => [
                  ...current,
                  { key: crypto.randomUUID(), name: "", value: "" },
                ]);
              }}
            >
              <IconPlus aria-hidden className="size-5" />
              Add spec
            </Button>
          </fieldset>
        </div>
      </div>

      {/* On a full page the save bar stays in view while the form scrolls,
          above the tab bar on phones. */}
      <div
        className={cn(
          "flex flex-col gap-3",
          page &&
            "sticky z-10 -mx-4 -mb-4 rounded-b-card border-t border-border bg-surface px-4 py-3 max-sm:bottom-[calc(4rem+env(safe-area-inset-bottom))] sm:-mx-5 sm:-mb-5 sm:bottom-0 sm:px-5",
        )}
      >
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="confirm" aria-disabled={isSaving}>
            {isSaving ? "Saving…" : vehicle ? "Save changes" : "Add rig"}
          </Button>
          {onCancel ? (
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          ) : (
            <Link
              href={cancelHref}
              className={buttonStyles({ variant: "ghost" })}
            >
              Cancel
            </Link>
          )}
        </div>
        <FormStatus status={status} />
      </div>
    </form>
  );
}

/** Add form when `vehicleId` is omitted, edit form otherwise. */
export function RigForm({ vehicleId }: { vehicleId?: string }) {
  const garage = useGarage();
  if (!garage) return <GarageLoading />;

  const vehicle = vehicleId
    ? (selectProfile(garage.data, vehicleId)?.vehicle ?? null)
    : null;
  if (vehicleId && !vehicle) return <RigNotFound />;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <DisplayHeading>
        {vehicle ? `Edit ${vehicle.name}` : "Add rig"}
      </DisplayHeading>
      <Card>
        <RigFormFields vehicle={vehicle} ownerId={garage.ownerId} page />
      </Card>
    </div>
  );
}
